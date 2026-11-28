from django.contrib import admin

from .models import (
    Character,
    ChatMessage,
    DiaryEntry,
    FavoriteTopic,
    Task,
    TaskCompletion,
    Topic,
)

admin.site.register(
    [Character, Topic, Task, DiaryEntry, ChatMessage, TaskCompletion, FavoriteTopic]
)
admin.site.site_header = "纸间来信 · 后台"
