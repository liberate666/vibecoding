from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import include, path, re_path


def spa(request, **kwargs):
    """把前端路由（/friends、/chat/1 等）交回给 index.html。"""
    index = settings.FRONTEND_DIST / "index.html"
    if not index.exists():
        raise Http404("前端尚未构建，开发时请使用 Vite 端口 5173")
    return FileResponse(open(index, "rb"), content_type="text/html")


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("api.urls")),
]

if settings.FRONTEND_DIST.exists():
    urlpatterns += [
        re_path(r"^(?P<path>.*)$", spa, name="spa"),
    ]
