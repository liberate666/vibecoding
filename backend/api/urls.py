from django.urls import path

from . import views

urlpatterns = [
    path("home/", views.home, name="home"),
    path("characters/", views.character_list, name="character-list"),
    path("ai/status/", views.ai_status, name="ai-status"),
    path("tts/", views.speech, name="tts"),
    path("chat/<int:character_id>/", views.chat, name="chat"),
    path("topics/", views.topic_list, name="topic-list"),
    path("topics/draw/", views.topic_draw, name="topic-draw"),
    path("topics/<int:topic_id>/favorite/", views.topic_favorite, name="topic-favorite"),
    path("icebreaker/opening/", views.icebreaker_opening, name="icebreaker-opening"),
    path("icebreaker/feedback/", views.icebreaker_feedback, name="icebreaker-feedback"),
    path("diaries/", views.diary_collection, name="diary-list"),
    path("tasks/", views.task_list, name="task-list"),
    path("tasks/<int:task_id>/complete/", views.task_complete, name="task-complete"),
]
