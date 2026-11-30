"""POST /api/internal/ai-queue/: run requests saved while the AI was busy (N3).

Called every 15 minutes by a scheduled GitHub Action. It isn't a user, so it
proves itself with a shared token (AI_QUEUE_TOKEN), compared in constant time.
"""

import hmac

from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from .ai_queue import process_queue


@csrf_exempt
@require_POST
def ai_queue_view(request):
    token = settings.AI_QUEUE_TOKEN
    if not token:
        return JsonResponse({"detail": "The AI queue isn't set up."}, status=503)
    sent = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    if not hmac.compare_digest(sent, token):
        return JsonResponse({"detail": "Not allowed."}, status=401)
    return JsonResponse(process_queue())
