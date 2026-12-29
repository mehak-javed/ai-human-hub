# AI Human Hub

![Backend CI](https://github.com/mehak-javed/ai-human-hub/actions/workflows/backend-ci.yml/badge.svg)
![Frontend CI](https://github.com/mehak-javed/ai-human-hub/actions/workflows/frontend-ci.yml/badge.svg)

**Live demo:** https://ai-human-hub.vercel.app · **API health:** https://ai-human-hub-api.onrender.com/api/health/
_The API runs on a free instance that sleeps when idle; the first request can take up to a minute._

Clients often struggle to explain what they want built, and developers lose days
chasing missing details. **AI Human Hub** lets a client describe their project by
voice. An AI interviewer finds the gaps and asks follow-up questions, then drafts
user stories with acceptance criteria and priorities. **Nothing reaches the
development team until people have approved it**: first the client, then our
team. Approved stories land in a private GitHub repository as issues.

## How it works

```mermaid
flowchart LR
    A[Client records<br/>their idea] --> B[Whisper<br/>speech to text]
    B -->|audio dropped| C[Mask personal data<br/>NAME, EMAIL, PHONE, ADDRESS]
    C --> D[AI finds gaps,<br/>asks up to 10 questions]
    D --> E[AI writes stories<br/>as validated JSON]
    E --> F{Client review}
    F -->|edit, add, remove,<br/>or rewrite with a note| F
    F -->|approve| G{Team review}
    G -->|edit, merge, split,<br/>reject - all logged| G
    G -->|Send to GitHub| H[Private repo:<br/>issues + requirements.md]
```

1. **Record:** the client explains their idea in the browser. Audio is held in
   memory only for transcription and never stored.
2. **Mask:** names, emails, phone numbers and addresses become `[NAME]`,
   `[EMAIL]`, `[PHONE]` and `[ADDRESS]` before any text reaches an AI model.
   The client can see exactly what the AI will see.
3. **Interview:** the AI checks the masked transcript against a checklist (users,
   roles, features, data, payments, login, deadlines) and asks up to 10 questions,
   one at a time. The client answers by voice, by text, or with "Not sure".
4. **Draft:** the AI writes user stories ("As a…, I want to…, so that…") with
   acceptance criteria and a Must / Should / Nice-to-have priority.
5. **Client review:** the client edits, removes or adds stories, or asks the AI
   to rewrite them with a note, then approves. Approved stories are locked.
6. **Team review:** an admin edits, merges, splits or rejects stories. Every
   change is recorded with who made it, when, and the wording before and after.
7. **Send to GitHub:** each story becomes an issue with its acceptance criteria
   as a checklist and a priority label, and `requirements.md` is committed.

## Responsible AI

- **Human in the loop:** AI drafts; people decide. Two approvals stand between
  the AI and the development team.
- **AI output is never trusted blindly:** every answer is validated against a
  strict schema (Pydantic). An invalid answer is retried once, then the backup
  provider is used; bad output can never reach the database.
- **Privacy by design:** audio is never stored, and the AI only ever receives
  masked text, including the client's own edits and notes. Our team also sees
  only the masked version.
- **Prompt-injection guard:** client text is passed as data inside tags, the
  prompt says to ignore instructions in it, and the output schema limits what
  an injected instruction could produce.
- **Resilience:** Cloudflare Workers AI is the primary model provider and Groq
  the backup. Switches are logged without client content.
- **Measured quality:** the team dashboard shows how many AI stories were
  approved unchanged versus edited, merged, split or rejected, and how much
  of each provider's free daily quota has been used.

## Security

- Every API request is authenticated with a verified Clerk session token.
- Clients only ever see their own projects; anything else returns 404, so a
  project's existence is never revealed. Admin endpoints check a role stored in
  our own database.
- A one-way status workflow (`interviewing → awaiting client → awaiting admin →
  sent to GitHub`) is enforced on the server: an action outside its stage gets
  409 Conflict.
- GitHub access uses a GitHub App, never a personal token. Each push gets a
  token limited to one **private** repository and to issues and contents, and
  it expires within an hour. Public repositories are refused.
- Clients can delete a project themselves; everything in it goes at once,
  and only a content-free record of the deletion is kept. Projects are
  deleted automatically 12 months after delivery.
- Secrets live only in environment variables; CORS allows only our frontend;
  HTTPS and HSTS are enforced; AI calls are rate-limited per user.

## Tech stack

| Layer | Technology |
|---|---|
| Backend and API | Python 3.14, Django 5.2, Django REST Framework |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Database | PostgreSQL 18 on Neon |
| Authentication | Clerk |
| Speech-to-text | Whisper large-v3-turbo on Cloudflare Workers AI, Groq as backup |
| Language models | Llama 3.3 70B on Workers AI, gpt-oss-120b on Groq as backup |
| GitHub integration | GitHub App (REST API: issues and contents) |
| Hosting | Render (API), Vercel (frontend) |
| Testing and CI | pytest (225 backend tests), ESLint, GitHub Actions with a Postgres service |

## Engineering decisions

Each significant decision is written up as an Architecture Decision Record:

| ADR | Decision |
|---|---|
| [0001](docs/adr/0001-monorepo-and-stack.md) | Monorepo with Django + DRF and Next.js |
| [0002](docs/adr/0002-postgres-on-neon.md) | PostgreSQL on Neon everywhere, including CI |
| [0003](docs/adr/0003-authentication-with-clerk.md) | Authentication with Clerk |
| [0004](docs/adr/0004-hosting-render-and-vercel.md) | Hosting on Render and Vercel |
| [0005](docs/adr/0005-ai-story-generation.md) | Validated JSON and a backup AI provider |
| [0006](docs/adr/0006-project-status-workflow.md) | A one-way status workflow |
| [0007](docs/adr/0007-admin-review.md) | Admin review with least privilege and a change log |
| [0008](docs/adr/0008-github-delivery.md) | GitHub delivery through an App, safe to retry |
| [0009](docs/adr/0009-progress-from-github.md) | Progress from GitHub issues: signed webhook plus a catch-up read |
| [0010](docs/adr/0010-data-model-extraction.md) | AI-extracted data model, confirmed by the client, tables in requirements.md |
| [0011](docs/adr/0011-audit-log.md) | Append-only audit log with no client words in it |
| [0012](docs/adr/0012-ai-busy-queue.md) | Save AI requests when every provider is busy; finish them on a schedule |
| [0013](docs/adr/0013-invite-only-clients.md) | Clients join by invitation only, through Clerk |
| [0014](docs/adr/0014-encrypted-weekly-backups.md) | Weekly backups, locked with the owner's key, kept by GitHub Actions |
| [0015](docs/adr/0015-clickable-demo.md) | Clickable demo: the AI picks blocks, our components draw them in a random theme |

## Running it locally

You need Python 3.14, Node.js 24, a Neon (or any PostgreSQL) database, a Clerk
application, and at least one AI provider key (Cloudflare Workers AI or Groq).

```bash
git clone https://github.com/mehak-javed/ai-human-hub.git
cd ai-human-hub/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env          # then fill in the values
python manage.py migrate
python manage.py runserver
```

In a second terminal:

```bash
cd ai-human-hub/frontend
npm install
cp .env.example .env.local    # then fill in the values
npm run dev
```

Open http://localhost:3000. To make yourself an admin after signing in once:

```bash
python manage.py set_role you@example.com admin
```

Run the tests with `pytest` in `backend/`, and `npm run lint` in `frontend/`.
Sending to GitHub needs a GitHub App: see [docs/github-app-setup.md](docs/github-app-setup.md).

## Repository structure

    backend/
      accounts/     users, roles, Clerk authentication
      projects/     interviews, masking, AI, reviews, GitHub delivery
      tests/        pytest suite (no test calls a real AI, Clerk or GitHub)
    frontend/       Next.js client and team pages
    docs/           use cases, ADRs, GitHub App setup

## Roadmap

- [x] Project setup: Django + DRF, Postgres, Clerk, Next.js, CI, deployment
- [x] Voice recording and transcription with a backup provider
- [x] Personal-data masking with unit tests
- [x] AI story generation with JSON validation and provider fallback
- [x] Follow-up questions answered by voice, text or "Not sure"
- [x] Client review and approval
- [x] Team review (edit, merge, split, reject) with a change log
- [x] Send to GitHub: issues and requirements.md
- [x] Team dashboard: overview, AI usage against the free limits (warns at 80%), AI acceptance rate, activity charts
- [x] Privacy: delete my project, Markdown export, 12-month retention clean-up, privacy notice
- [x] Progress: closed GitHub issues show as built for the client and the team (signed webhook + catch-up sync)
- [x] Data model: AI extracts entities, fields and relationships; the client confirms; tables in requirements.md
- [x] Audit log: every AI output, change, approval and push, read-only, filterable by project
- [x] "Busy today": requests are saved when the free AI limit is hit and finished automatically every 15 minutes
- [x] Invite-only: the team invites clients by email from the app (Clerk invitations, Restricted sign-up)
- [x] Launch checks: sign-in, pause and resume, transcription speed, phone layout, free-tier budget ([results](docs/launch-checks.md))
- [x] Weekly database backups: encrypted with the owner's key, kept 90 days, age shown on the dashboard ([how to restore](docs/backups.md))
- [x] Clickable demo: the client sees their stories as screens, in a random look, before approving

See [docs/use-cases.md](docs/use-cases.md) for the full specification.

Decided against, for now (reasons on each issue):

- **Always-on API** ([#45](https://github.com/mehak-javed/ai-human-hub/issues/45)): the free Render plan sleeps when idle, so the first request can wait about a minute. A paid instance (from $7/month) is one setting away, worth it once there are paying clients.
- **GitHub project board** ([#30](https://github.com/mehak-javed/ai-human-hub/issues/30)): GitHub Apps can't manage boards on personal accounts, and the client's progress bar from closed issues already covers the need.


## License

[MIT](LICENSE)
