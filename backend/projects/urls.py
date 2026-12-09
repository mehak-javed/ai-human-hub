from django.urls import path
from rest_framework.routers import SimpleRouter

from .admin_api import AdminProjectViewSet, audit_view, dashboard_view
from .views import ProjectViewSet, mark_notifications_read_view, notifications_view
from .queue_endpoint import ai_queue_view
from .webhooks import github_webhook

router = SimpleRouter()
router.register("projects", ProjectViewSet, basename="project")
# Our team's review of every client's projects (A3, A4). Admin role only.
router.register("admin/projects", AdminProjectViewSet, basename="admin-project")

urlpatterns = [
    path("admin/dashboard/", dashboard_view, name="admin-dashboard"),
    path("admin/audit/", audit_view, name="admin-audit"),
    path("github/webhook/", github_webhook, name="github-webhook"),
    path("internal/ai-queue/", ai_queue_view, name="ai-queue"),
    path("notifications/", notifications_view, name="notifications"),
    path("notifications/read/", mark_notifications_read_view, name="notifications-read"),
    *router.urls,
]