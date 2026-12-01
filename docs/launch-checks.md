# Launch checks (December 2026)

Evidence for the requirements that are checked rather than built. Each was
run against the live site or the live AI providers on the date shown.

## C1 Sign up and sign in: passed (1 Dec 2026)

- A client is invited from **Team review → Invite clients**; the email's link
  opens our own `/sign-up` page with the address filled in, and after sign-up
  the client lands on their projects (tested live with a real inbox).
- `/sign-in` offers **Continue with Google** and **email and password**.
- Without an invitation, `/sign-up` shows Clerk's "Access restricted"
  (Clerk sign-up mode: Restricted).
- Clients see only their own projects: another client's project is "not
  found" (tests in `test_projects_api.py`, `test_admin_api.py`).
- Known limit: Clerk is a *development* instance. Its links can fail with
  "Unauthorized request" in private windows and in Gmail's built-in browser;
  a normal browser works. A production Clerk instance (needs our own domain)
  removes this and the "Development mode" label.

## C7 Pause and resume an interview: passed (1 Dec 2026)

- Every recording and every answer is saved by its own request, the moment
  it's made; nothing waits for the end of the interview.
- Coming back on any device, the page opens the first unanswered question.
- Test: `test_a_client_can_stop_and_carry_on_later` (answer one, mark one
  "Not sure", read back from a fresh session: the third is next).

## N4 Transcription speed (≤ 10 s for a 2-minute recording): passed (1 Dec 2026)

A 1 min 49 s spoken project brief (405 words, AAC/MP4, the format iPhones
record in), sent to each provider with the code the live site uses:

| Provider | Run 1 | Run 2 |
|---|---|---|
| Workers AI, whisper-large-v3-turbo (first choice) | 4.8 s | 7.9 s |
| Groq, whisper-large-v3-turbo (backup) | 0.8 s | 0.7 s |

Not included: if the free API host is asleep, the first request of the day
waits up to about a minute while it wakes (see N5).

## N6 Mobile friendly: layout passed (1 Dec 2026)

- Home, dashboard, a project, new project and privacy pages measured inside
  a 390-pixel-wide frame on the live site: nothing wider than the screen.
- Recording on iPhones: Safari records `audio/mp4`; the recorder falls back
  to it, the API accepts it, and both providers transcribed it (N4 above).
- Still worth a hands-on try on a real phone before launch: record, answer,
  approve.

## N1 Stay within the free tiers (checked 1 Dec 2026)

### Free limits

| Service | Free limit | Source |
|---|---|---|
| Cloudflare Workers AI | 10,000 neurons a day (resets 00:00 UTC) | [pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| Groq, gpt-oss-120b | 30 requests/min, 1,000 requests and 200,000 tokens a day | [rate limits](https://console.groq.com/docs/rate-limits) |
| Groq, whisper-large-v3-turbo | 20 requests/min, 2,000 a day, 28,800 audio seconds a day | [rate limits](https://console.groq.com/docs/rate-limits) |
| Render (API) | 750 instance hours a month; sleeps after 15 min idle | [free plan](https://render.com/docs/free) |
| Neon (Postgres) | 1 GB storage and 100 CU-hours a month per project | [free plan](https://neon.com/faqs/free-plan-limits-and-quotas) |
| Clerk (sign-in) | 50,000 monthly retained users | [changelog](https://clerk.com/changelog/2026-02-05-new-plans-more-value) |
| GitHub Actions | free for public repositories | |

### What one project uses (estimate)

A typical project: 5 minutes of recordings, follow-up questions, stories, a
data summary and one rewrite. Workers AI rates: Whisper 46.63 neurons per
audio minute; Llama 3.3 70B 26,668 neurons per million input tokens and
204,805 per million output tokens.

| Step | Workers AI neurons |
|---|---|
| 5 min of transcription | ~235 |
| Follow-up questions (~2.5k in, 0.6k out) | ~190 |
| Stories (~4k in, 1.5k out) | ~415 |
| Data summary (~4k in, 1.2k out) | ~355 |
| One rewrite (~5k in, 1.5k out) | ~440 |
| **Total** | **~1,600** |

- **Workers AI** covers about **6 new projects a day**.
- **Groq** then takes over: its token limit (about 20,000 tokens a project)
  allows about **10 more**, and its Whisper limit (8 hours of audio a day) is
  not the bottleneck.
- So roughly **15 new projects a day** before the "Busy today" queue (N3)
  starts saving requests for the next day. Enough for an agency's intake.
- **Render**: 750 hours covers one service all month (744 h), but it sleeps
  when idle (N5). **Neon**: a project is tens of kilobytes of text, so 1 GB is
  thousands of projects. **Clerk**: far above our client numbers.
- The team dashboard shows actual daily use against these limits and warns
  at 80%.

### Before launching with paying clients

- Re-check these limits: they change (Clerk's free tier went from 10,000 to
  50,000 in 2026; some Workers AI models moved to the paid plan in July 2026).
- Vercel's free Hobby plan is for non-commercial use; a commercial launch
  needs Vercel Pro.
- Render's free API sleeps; a paid instance (from $7 a month) keeps it awake
  (N5).

## P5 Weekly backup: passed (1 Dec 2026)

- First real run of `backup.yml`: the copy held **22 tables** of live data
  and passed `pg_restore --list`; it was locked with the owner's age key and
  kept as `ai-human-hub-2026-12-01.dump.age` (72 KB) until 1 March 2027.
- The team dashboard showed **"Last backup: Today"** with no warning.
- **Restore test:** the owner downloaded the file, unlocked it with the
  private key on their Mac and listed it with `pg_restore`: all **22 tables**
  present (docs/backups.md, steps 1–3).
