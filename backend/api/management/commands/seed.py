from django.core.management.base import BaseCommand

from api.models import Character, Task, Topic

CHARACTERS = [
    {
        "name": "小满",
        "role": "温柔倾听者",
        "tagline": "今天有什么想分享的故事吗？",
        "description": "她说话很慢，像下午三点的阳光。不会催你，也不会评判你，只会把你说的每一句话认真收好。",
        "traits": "温柔,耐心,会倾听",
        "avatar": "🌙",
        "color": "#F1D5D0",
        "greeting": "我在的。慢慢说，不着急。",
        "sort_order": 1,
    },
    {
        "name": "阿屿",
        "role": "社交气氛组",
        "tagline": "走！今天我们来认识新朋友！",
        "description": "自带 BGM 的人。擅长把冷场变成热闹，也乐意陪你练第一句开场白，哪怕你紧张到说错。",
        "traits": "热情,主动,会热场",
        "avatar": "☀️",
        "color": "#E9D3AE",
        "greeting": "来啦来啦！今天想从哪句开场白开始练？",
        "sort_order": 2,
    },
    {
        "name": "林间",
        "role": "慢热观察者",
        "tagline": "不用着急，慢慢聊就好。",
        "description": "话不多，但每句都在点上。适合不想被热情淹没的时候，安静地陪你把一件事想清楚。",
        "traits": "安静,细腻,慢热",
        "avatar": "🌿",
        "color": "#C8D5C0",
        "greeting": "嗯，坐吧。不用急着说话。",
        "sort_order": 3,
    },
    {
        "name": "橘子",
        "role": "幽默话题王",
        "tagline": "尴尬？不存在的！",
        "description": "一个把社死现场讲成脱口秀的人。会用玩笑化解尴尬，也会在你难过时收起段子，认真听你说。",
        "traits": "幽默,机灵,话题多",
        "avatar": "🍊",
        "color": "#F0C9A8",
        "greeting": "嘿！我刚刚在跟自己讲冷笑话，你要听吗？",
        "sort_order": 4,
    },
]

TOPICS = [
    ("第一次见面时，你最想让别人记住你的哪一点？", "first-meet"),
    ("和陌生人开口的第一句话，你通常会说什么？", "first-meet"),
    ("认识新朋友时，你更在意对方的外表还是谈吐？", "first-meet"),
    ("如果只能问对方一个问题，你会问什么？", "first-meet"),
    ("最近有什么让你感到开心的小事？", "friend"),
    ("你和最好的朋友是怎么认识的？", "friend"),
    ("朋友难过的时候，你通常怎么安慰？", "friend"),
    ("你觉得一段友谊里最重要的是什么？", "friend"),
    ("如果可以拥有一种超能力，你最想要什么？", "hobby"),
    ("最近在追什么剧、玩什么游戏？", "hobby"),
    ("你最喜欢哪一种天气？为什么？", "hobby"),
    ("有没有一件事，你一直想学但还没开始？", "hobby"),
    ("如果明天不用上班或上学，你会做什么？", "light"),
    ("如果可以去任何地方旅行，你会去哪？", "light"),
    ("最近踩过最离谱的坑是什么？", "light"),
    ("如果可以和过去的自己说一句话，你会说什么？", "light"),
]

TASKS = [
    ("主动说一句你好", "对便利店店员、同事或同学都可以。", "🌱", "勇敢开口"),
    ("向别人提出一个问题", "哪怕是「现在几点」也算。", "💌", "主动交流"),
    ("和朋友聊一个新话题", "试着用今天抽到的话题卡。", "🌷", "真诚倾听"),
    ("尝试表达自己的观点", "先说「我觉得」，再补一句理由。", "⭐", "成功破冰"),
    ("主动开启一次对话", "你选对象、你开头，就已经很勇敢了。", "☀️", "社交小达人"),
]


class Command(BaseCommand):
    help = "写入「纸间来信」的初始角色、话题卡与成长任务"

    def handle(self, *args, **options):
        for data in CHARACTERS:
            Character.objects.update_or_create(name=data["name"], defaults=data)

        for text, scene in TOPICS:
            Topic.objects.update_or_create(text=text, defaults={"scene": scene})

        for index, (title, hint, emoji, sticker) in enumerate(TASKS, start=1):
            Task.objects.update_or_create(
                day_index=index,
                defaults={
                    "title": title,
                    "hint": hint,
                    "sticker_emoji": emoji,
                    "sticker_name": sticker,
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"完成：{Character.objects.count()} 个角色、"
                f"{Topic.objects.count()} 张话题卡、{Task.objects.count()} 个任务"
            )
        )
