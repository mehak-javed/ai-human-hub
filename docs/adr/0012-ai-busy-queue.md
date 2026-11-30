# ADR 0012: Save AI requests when every provider is busy, finish them on a schedule

## Status

Accepted (2026-11-30)

## Context

We run on free AI plans (N1). When Workers AI and Groq are both over their
daily limit or down, a client asking for questions, stories or a data
summary used to get "Our AI is busy, try again later" (503) and had to come
back and press the button again. N3 asks for a polite message and for the
job to be done later instead.

We have no background worker: the free Render plan runs only the web
process, and it sleeps when idle.

## Decision

- **Save, don't fail.** When every provider fails, the request becomes an
  `AIJob` (kind and, for a rewrite, the client's note *already masked*) and
  the API answers **202** with "Busy today… we'll finish it automatically".
  Asking again while one waits keeps a single job (a partial unique
  constraint), with the newest note.
- **One code path.** `projects/ai_jobs.py` holds the AI work (questions,
  stories, rewrite, data summary). The views call it now; the queue calls the
  same functions later.
- **A scheduled GitHub Action** calls `POST /api/internal/ai-queue/` every 15
  minutes with a Bearer token (`AI_QUEUE_TOKEN`, compared in constant time).
  The first call also wakes the sleeping API. Each call starts jobs for at
  most ~20 seconds, oldest first, inside gunicorn's 120-second limit.
- **Stop at the first "still busy".** If the AI is still over its limit, the
  other jobs would fail too, so we stop and don't spend tomorrow's quota.
- **Only what still makes sense.** A job is cancelled if the project moved on
  (e.g. the stories were written another way, or the client approved).
- **Give up after about two days** (192 tries), recorded in the audit log.
- **Recordings aren't queued.** Their audio is never stored (privacy), so a
  failed transcription still asks the client to record again.

## Consequences

- Clients never lose a request because of our free limits; they see what's
  waiting on their project page and the result appears by itself.
- No email yet: the message says "check back here". Emailing when a job
  finishes needs an email provider, which we don't have.
- GitHub's scheduled runs can start late when GitHub is busy, so "within 15
  minutes" is "usually within half an hour".
- One more shared secret to manage (P6), in Render and in the repo's Actions
  secrets.
