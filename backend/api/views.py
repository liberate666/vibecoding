import json
import random
from datetime import timedelta

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt

from . import llm, tts
from .content import (
    SCENE_LABELS,
    SUGGESTIONS,
    evaluate_scene,
    generate_openings,
)
from .models import (
    MOOD_LABELS,
    Character,
    ChatMessage,
    DiaryEntry,
    FavoriteTopic,
    Task,
    TaskCompletion,
    Topic,
)

WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"]

AFFIRMATIONS = [
    "每一次对话，都是新的故事。",
    "不用成为社交达人，只要比昨天多开口一句。",
    "你不需要讨好所有人，只需要找到聊得来的人。",
    "慢一点没关系，真诚会被听见。",
    "今天的勇气，会变成明天的习惯。",
]


def _session_key(request):
    if not request.session.session_key:
        request.session.create()
    return request.session.session_key


def _body(request):
    try:
        return json.loads(request.body.decode("utf-8") or "{}")
    except (ValueError, UnicodeDecodeError):
        return {}


def character_dict(character):
    return {
        "id": character.id,
        "name": character.name,
        "role": character.role,
        "tagline": character.tagline,
        "description": character.description,
        "traits": [t for t in character.traits.split(",") if t],
        "avatar": character.avatar,
        "color": character.color,
        "greeting": character.greeting,
        "suggestions": SUGGESTIONS.get(character.name, [])[:4],
    }


def topic_dict(topic, favorite_ids=None):
    return {
        "id": topic.id,
        "text": topic.text,
        "scene": topic.scene,
        "scene_label": dict(Topic._meta.get_field("scene").choices).get(topic.scene, ""),
        "favorite": bool(favorite_ids and topic.id in favorite_ids),
    }


def diary_dict(entry):
    label, emoji = MOOD_LABELS.get(entry.mood, ("平静", "🍃"))
    return {
        "id": entry.id,
        "date": entry.date.isoformat(),
        "date_label": f"{entry.date.month}月{entry.date.day}日",
        "mood": entry.mood,
        "mood_label": label,
        "mood_emoji": emoji,
        "content": entry.content,
        "highlight": entry.highlight,
    }


def _summary(session_key):
    entries = list(DiaryEntry.objects.filter(session_key=session_key).order_by("-date"))
    if not entries:
        return {"count": 0, "average": 0, "streak": 0, "text": "写下第一篇手账，就是很好的开始。"}

    average = round(sum(e.mood for e in entries) / len(entries), 1)
    dates = {e.date for e in entries}
    streak = 0
    cursor = timezone.localdate()
    while cursor in dates:
        streak += 1
        cursor -= timedelta(days=1)

    if average >= 4:
        text = "这一周你的心情整体明亮，记得把让你开心的小事记下来。"
    elif average >= 3:
        text = "日子有起有伏，但你一直在认真记录，这本身就很了不起。"
    else:
        text = "最近有些辛苦吧。允许自己慢一点，手账会替你记得走过的路。"

    return {"count": len(entries), "average": average, "streak": streak, "text": text}


def home(request):
    session_key = _session_key(request)
    today = timezone.localdate()
    hour = timezone.localtime().hour
    if hour < 11:
        greeting = "早上好"
    elif hour < 14:
        greeting = "中午好"
    elif hour < 18:
        greeting = "下午好"
    else:
        greeting = "晚上好"

    tasks = list(Task.objects.all())
    done_ids = set(
        TaskCompletion.objects.filter(session_key=session_key).values_list("task_id", flat=True)
    )
    total = len(tasks)
    daily_task = None
    if total:
        daily_task = tasks[(today.toordinal() - 1) % total]
        if daily_task.id in done_ids:
            daily_task = next((t for t in tasks if t.id not in done_ids), daily_task)

    today_diary = DiaryEntry.objects.filter(session_key=session_key, date=today).first()
    topics = list(Topic.objects.all())
    daily_topic = topics[(today.toordinal() - 1) % len(topics)] if topics else None
    favorite_ids = set(
        FavoriteTopic.objects.filter(session_key=session_key).values_list("topic_id", flat=True)
    )

    return JsonResponse(
        {
            "greeting": greeting,
            "date_label": f"{today.month}月{today.day}日 · 星期{WEEKDAYS[today.weekday()]}",
            "affirmation": random.choice(AFFIRMATIONS),
            "daily_task": (
                {
                    "id": daily_task.id,
                    "day_index": daily_task.day_index,
                    "title": daily_task.title,
                    "hint": daily_task.hint,
                    "sticker_emoji": daily_task.sticker_emoji,
                    "sticker_name": daily_task.sticker_name,
                    "completed": daily_task.id in done_ids,
                }
                if daily_task
                else None
            ),
            "progress": {"done": len(done_ids), "total": total},
            "mood": diary_dict(today_diary) if today_diary else None,
            "characters": [character_dict(c) for c in Character.objects.all()[:3]],
            "daily_topic": topic_dict(daily_topic, favorite_ids) if daily_topic else None,
            "recent_diaries": [
                diary_dict(e) for e in DiaryEntry.objects.filter(session_key=session_key)[:2]
            ],
            "summary": _summary(session_key),
        }
    )


def character_list(request):
    return JsonResponse({"characters": [character_dict(c) for c in Character.objects.all()]})


def ai_status(request):
    configured = llm.is_configured()
    return JsonResponse(
        {
            "configured": configured,
            "provider": "DeepSeek",
            "model": settings.LLM_MODEL if configured else "",
            "tts": tts.is_available(),
        }
    )


@csrf_exempt
def speech(request):
    if request.method != "POST":
        return JsonResponse({"error": "不支持的方法"}, status=405)
    text = str(_body(request).get("text", "")).strip()[:300]
    if not text:
        return JsonResponse({"error": "没有要朗读的内容"}, status=400)

    audio = tts.synthesize(text)
    if not audio:
        return JsonResponse({"error": "语音合成暂不可用"}, status=503)

    response = HttpResponse(audio, content_type="audio/mpeg")
    response["Cache-Control"] = "public, max-age=86400"
    return response


@csrf_exempt
def chat(request, character_id):
    session_key = _session_key(request)
    try:
        character = Character.objects.get(id=character_id)
    except Character.DoesNotExist:
        return JsonResponse({"error": "角色不存在"}, status=404)

    if request.method == "GET":
        messages = list(
            ChatMessage.objects.filter(session_key=session_key, character=character).order_by("id")
        )
        return JsonResponse(
            {
                "character": character_dict(character),
                "messages": [
                    {"role": m.role, "content": m.content, "id": m.id} for m in messages[-60:]
                ],
                "suggestions": SUGGESTIONS.get(character.name, [])[:4],
            }
        )

    if request.method == "POST":
        content = str(_body(request).get("content", "")).strip()
        if not content:
            return JsonResponse({"error": "说点什么吧"}, status=400)
        if len(content) > 500:
            content = content[:500]

        history = list(
            ChatMessage.objects.filter(
                session_key=session_key, character=character
            ).order_by("-id")[:10]
        )
        history.reverse()

        user_message = ChatMessage.objects.create(
            session_key=session_key, character=character, role="user", content=content
        )
        reply_text, engine = llm.reply(character, history, content)
        ai_message = ChatMessage.objects.create(
            session_key=session_key, character=character, role="ai", content=reply_text
        )
        return JsonResponse(
            {
                "user": {"role": "user", "content": user_message.content, "id": user_message.id},
                "reply": {"role": "ai", "content": ai_message.content, "id": ai_message.id},
                "suggestions": llm.suggestions(character),
                "engine": engine,
            }
        )

    return JsonResponse({"error": "不支持的方法"}, status=405)


def topic_list(request):
    session_key = _session_key(request)
    scene = request.GET.get("scene", "")
    queryset = Topic.objects.all()
    if scene:
        queryset = queryset.filter(scene=scene)
    favorite_ids = set(
        FavoriteTopic.objects.filter(session_key=session_key).values_list("topic_id", flat=True)
    )
    topic_scenes = Topic._meta.get_field("scene").choices
    return JsonResponse(
        {
            "topics": [topic_dict(t, favorite_ids) for t in queryset],
            "scenes": [{"value": key, "label": label} for key, label in topic_scenes],
        }
    )


def topic_draw(request):
    session_key = _session_key(request)
    scene = request.GET.get("scene", "")
    queryset = Topic.objects.all()
    if scene:
        queryset = queryset.filter(scene=scene)
    topics = list(queryset)
    if not topics:
        return JsonResponse({"error": "这个话题分类还没有卡片"}, status=404)
    topic = random.choice(topics)
    favorite_ids = set(
        FavoriteTopic.objects.filter(session_key=session_key).values_list("topic_id", flat=True)
    )
    return JsonResponse({"topic": topic_dict(topic, favorite_ids)})


@csrf_exempt
def topic_favorite(request, topic_id):
    if request.method != "POST":
        return JsonResponse({"error": "不支持的方法"}, status=405)
    session_key = _session_key(request)
    try:
        topic = Topic.objects.get(id=topic_id)
    except Topic.DoesNotExist:
        return JsonResponse({"error": "话题不存在"}, status=404)

    favorite = FavoriteTopic.objects.filter(session_key=session_key, topic=topic).first()
    if favorite:
        favorite.delete()
        is_favorite = False
    else:
        FavoriteTopic.objects.create(session_key=session_key, topic=topic)
        is_favorite = True
    return JsonResponse({"favorite": is_favorite, "id": topic.id})


@csrf_exempt
def icebreaker_opening(request):
    if request.method != "POST":
        return JsonResponse({"error": "不支持的方法"}, status=405)
    body = _body(request)
    scene = body.get("scene", "newfriend")
    tone = body.get("tone", "natural")
    name = str(body.get("name", "")).strip()[:8] or "我"
    lines, tip = generate_openings(scene, tone, name)
    return JsonResponse(
        {
            "lines": lines,
            "tip": tip,
            "scene_label": SCENE_LABELS.get(scene, "想认识新朋友"),
        }
    )


@csrf_exempt
def icebreaker_feedback(request):
    if request.method != "POST":
        return JsonResponse({"error": "不支持的方法"}, status=405)
    body = _body(request)
    messages = body.get("messages", [])
    if not isinstance(messages, list):
        messages = []
    return JsonResponse(evaluate_scene(messages))


@csrf_exempt
def diary_collection(request):
    session_key = _session_key(request)

    if request.method == "GET":
        entries = DiaryEntry.objects.filter(session_key=session_key)[:30]
        return JsonResponse(
            {"diaries": [diary_dict(e) for e in entries], "summary": _summary(session_key)}
        )

    if request.method == "POST":
        body = _body(request)
        try:
            mood = int(body.get("mood", 3))
        except (TypeError, ValueError):
            mood = 3
        mood = min(5, max(1, mood))
        defaults = {"mood": mood}
        if "content" in body:
            defaults["content"] = str(body.get("content", "")).strip()[:1000]
        if "highlight" in body:
            defaults["highlight"] = str(body.get("highlight", "")).strip()[:160]

        entry, created = DiaryEntry.objects.update_or_create(
            session_key=session_key,
            date=timezone.localdate(),
            defaults=defaults,
        )
        return JsonResponse(
            {
                "diary": diary_dict(entry),
                "created": created,
                "summary": _summary(session_key),
            }
        )

    return JsonResponse({"error": "不支持的方法"}, status=405)


def task_list(request):
    session_key = _session_key(request)
    done_ids = set(
        TaskCompletion.objects.filter(session_key=session_key).values_list("task_id", flat=True)
    )
    tasks = [
        {
            "id": t.id,
            "day_index": t.day_index,
            "title": t.title,
            "hint": t.hint,
            "sticker_emoji": t.sticker_emoji,
            "sticker_name": t.sticker_name,
            "completed": t.id in done_ids,
        }
        for t in Task.objects.all()
    ]
    return JsonResponse(
        {
            "tasks": tasks,
            "progress": {"done": len(done_ids), "total": len(tasks)},
        }
    )


@csrf_exempt
def task_complete(request, task_id):
    if request.method != "POST":
        return JsonResponse({"error": "不支持的方法"}, status=405)
    session_key = _session_key(request)
    try:
        task = Task.objects.get(id=task_id)
    except Task.DoesNotExist:
        return JsonResponse({"error": "任务不存在"}, status=404)

    TaskCompletion.objects.get_or_create(session_key=session_key, task=task)
    total = Task.objects.count()
    done = TaskCompletion.objects.filter(session_key=session_key).count()
    return JsonResponse(
        {
            "completed": True,
            "sticker": {"emoji": task.sticker_emoji, "name": task.sticker_name},
            "progress": {"done": done, "total": total},
        }
    )
