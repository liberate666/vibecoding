from django.db import models


SCENE_CHOICES = [
    ("first-meet", "初次见面"),
    ("friend", "朋友聊天"),
    ("hobby", "兴趣爱好"),
    ("light", "轻松趣味"),
]

MOOD_LABELS = {
    1: ("低落", "🌧️"),
    2: ("疲惫", "🌫️"),
    3: ("平静", "🍃"),
    4: ("开心", "🌤️"),
    5: ("超棒", "🌈"),
}


class Character(models.Model):
    name = models.CharField(max_length=20)
    role = models.CharField(max_length=30)
    tagline = models.CharField(max_length=80)
    description = models.TextField()
    traits = models.CharField(max_length=100)
    avatar = models.CharField(max_length=8, default="🌙")
    color = models.CharField(max_length=16, default="#F1D5D0")
    greeting = models.CharField(max_length=120)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "id"]

    def __str__(self):
        return self.name


class Topic(models.Model):
    text = models.CharField(max_length=160)
    scene = models.CharField(max_length=20, choices=SCENE_CHOICES, default="light")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.text


class Task(models.Model):
    day_index = models.PositiveIntegerField(default=1)
    title = models.CharField(max_length=60)
    hint = models.CharField(max_length=120, blank=True)
    sticker_emoji = models.CharField(max_length=8, default="🌱")
    sticker_name = models.CharField(max_length=20, default="勇敢开口")

    class Meta:
        ordering = ["day_index", "id"]

    def __str__(self):
        return f"第{self.day_index}天 · {self.title}"


class DiaryEntry(models.Model):
    session_key = models.CharField(max_length=64, db_index=True)
    date = models.DateField()
    mood = models.PositiveSmallIntegerField(default=3)
    content = models.TextField(blank=True)
    highlight = models.CharField(max_length=160, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]
        unique_together = ("session_key", "date")

    def __str__(self):
        return f"{self.date} · {self.content[:12]}"


class ChatMessage(models.Model):
    session_key = models.CharField(max_length=64, db_index=True)
    character = models.ForeignKey(Character, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=10, choices=[("user", "用户"), ("ai", "AI")])
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


class TaskCompletion(models.Model):
    session_key = models.CharField(max_length=64, db_index=True)
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="completions")
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("session_key", "task")


class FavoriteTopic(models.Model):
    session_key = models.CharField(max_length=64, db_index=True)
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name="favorites")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("session_key", "topic")
