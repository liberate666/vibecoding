"""DeepSeek 大模型接入（OpenAI 兼容接口）。

未配置 Key 或调用失败时自动回退到 content.py 的本地规则引擎，
保证页面始终有回复可用。
"""
import json
import logging
import urllib.error
import urllib.request

from django.conf import settings

from .content import generate_reply, suggestions_for

logger = logging.getLogger(__name__)

STYLE_GUIDES = {
    "小满": "语速舒缓，常用「嗯」「我在」这样的短句接住对方，不催促，不评判。",
    "阿屿": "语气热情有活力，会主动给一个小行动建议，偶尔用感叹号，但不油腻。",
    "林间": "安静克制，句子偏短，留一点空白，不急着填满对话。",
    "橘子": "轻松幽默，会适度自嘲和玩梗，但对方难过时先收起玩笑认真回应。",
}

TONE_EXAMPLES = {
    "小满": "用户说「今天开会说错话了，好丢脸」。可以回：嗯，那种感觉确实很难受。"
    "不过你能记得自己哪句说错了，说明你其实很在意这次表达。要不要说说当时的场景？",
    "阿屿": "用户说「明天要去聚会，一个人都不认识」。可以回：一个人去反而自由！"
    "先找个同样站着的人问一句「你也是一个人来的吗」，成功率很高。要不要我陪你先练一遍？",
    "林间": "用户说「我好像不太会聊天」。可以回：嗯，我听见了。不会聊天，可能只是还没遇到"
    "让你放松的人。你想先从哪一种场合试起？",
    "橘子": "用户说「刚刚打招呼对方没理我」。可以回：恭喜，你完成了今日份勇敢！"
    "对方没理你，可能只是戴着耳机在听歌。下次换个没戴耳机的人，命中率立刻上升。",
}


def is_configured():
    return bool(settings.LLM_API_KEY)


def build_system_prompt(character):
    style = STYLE_GUIDES.get(character.name, "自然、温和、像朋友一样说话。")
    example = TONE_EXAMPLES.get(character.name, "")
    return (
        f"你是「纸间来信」社交手账里的 AI 角色「{character.name}」，身份是{character.role}。\n"
        f"你的性格标签：{character.traits}。\n"
        f"说话风格：{style}\n"
        f"示例语气（只学语气，不要照抄）：{example}\n"
        "你正在陪一位年轻人练习社交、破冰和记录情绪。\n"
        "回复要求：\n"
        "1. 先具体回应用户这句话里的细节，不要答非所问，也不要套用固定模板。\n"
        "2. 用简体中文口语，2-4 句，不超过 120 字，最多问一个问题。\n"
        "3. 先回应对方的感受，再给一个具体、可执行的小建议或追问。\n"
        "4. 不说教，不用长篇列表，不重复对方的原话。\n"
        "5. 输出纯文本：不用 Markdown、不用列表符号、不用表情符号，方便直接朗读。\n"
        "6. 你是 AI 角色，不要声称自己是真人；被问及时坦白。\n"
        "7. 不评判用户的人格，只讨论这一次的表达和做法。\n"
        "8. 如果对方表达自伤、自杀或严重心理危机，先温和共情，再建议联系信任的人"
        "或当地心理援助热线（中国大陆可拨打 12356），不要提供诊断。"
    )


def _request(character, history, content):
    messages = [{"role": "system", "content": build_system_prompt(character)}]
    for message in history[-10:]:
        messages.append(
            {
                "role": "assistant" if message.role == "ai" else "user",
                "content": message.content,
            }
        )
    messages.append({"role": "user", "content": content})

    payload = json.dumps(
        {
            "model": settings.LLM_MODEL,
            "messages": messages,
            "temperature": 0.85,
            "max_tokens": 320,
            "stream": False,
        },
        ensure_ascii=False,
    ).encode("utf-8")

    request = urllib.request.Request(
        f"{settings.LLM_BASE_URL}/chat/completions",
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {settings.LLM_API_KEY}",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=settings.LLM_TIMEOUT) as response:
        data = json.loads(response.read().decode("utf-8"))
    text = data["choices"][0]["message"]["content"].strip()
    return text[:800] or None


def reply(character, history, content):
    """返回 (回复文本, 引擎标识)。引擎标识为 llm 或 fallback。"""
    if is_configured():
        try:
            text = _request(character, history, content)
            if text:
                return text, "llm"
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="ignore")[:300]
            logger.warning("DeepSeek HTTP %s: %s", exc.code, detail)
        except Exception as exc:  # 网络、超时、返回结构异常
            logger.warning("DeepSeek 调用失败，回退本地引擎: %s", exc)

    text, _ = generate_reply(character.name, content)
    return text, "fallback"


def suggestions(character):
    return suggestions_for(character.name)
