from django.urls import path

from . import views

urlpatterns = [
    path("me/", views.me, name="me"),
    path("admin/invitations/", views.invitations_view, name="admin-invitations"),
    path(
        "admin/invitations/<str:invitation_id>/revoke/",
        views.revoke_invitation_view,
        name="admin-invitation-revoke",
    ),
]