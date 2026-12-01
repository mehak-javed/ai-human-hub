from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import invitations
from .permissions import IsAdminRole


@api_view(["GET"])
def me(request):
    """Return the signed-in user. Requires a valid Clerk session token."""
    user = request.user
    return Response(
        {
            "id": user.id,
            "clerk_id": user.clerk_id,
            "role": user.role,
            "email": user.email,
            "name": user.display_name,
        }
    )

# --- Invitations (A1) -------------------------------------------------------------


class InviteSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


def invitation_json(invitation: invitations.Invitation) -> dict:
    return {
        "id": invitation.id,
        "email": invitation.email,
        "status": invitation.status,
        "created_at": invitation.created_at,
        "expires_at": invitation.expires_at,
    }


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated, IsAdminRole])
def invitations_view(request):
    """GET: invitations waiting to be accepted. POST {email}: invite a client."""
    try:
        if request.method == "GET":
            return Response({"invitations": [invitation_json(i) for i in invitations.pending()]})
        serializer = InviteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = invitations.invite(serializer.validated_data["email"].strip().lower())
    except invitations.InvitationError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    return Response(invitation_json(created), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsAdminRole])
def revoke_invitation_view(request, invitation_id: str):
    """Cancel an invitation before it's used; its link stops working."""
    try:
        invitations.revoke(invitation_id)
    except invitations.InvitationError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    return Response(status=status.HTTP_204_NO_CONTENT)
