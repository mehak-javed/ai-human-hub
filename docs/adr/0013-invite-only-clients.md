# ADR 0013: Clients join by invitation only, through Clerk

## Status

Accepted (2026-12-01)

## Context

Until now anyone could sign up and start a project, which spends our free AI
quota and isn't how an agency works (A1). The team should invite each
client, and only invited people should get in.

## Decision

- **The team invites from the app.** `/admin/invite` sends
  `POST /api/admin/invitations/ {email}` (team role only), which asks Clerk's
  Backend API to create an invitation: Clerk sends the email, the link works
  once and expires after 7 days. The page lists invitations waiting to be
  accepted and can cancel one (`.../revoke/`).
- **Our own sign-up page handles the link.** The invitation's `redirect_url`
  is `<FRONTEND_URL>/sign-up`, a page with Clerk's `<SignUp/>` form inside our
  layout; it reads the invitation from the link. (First version left it out:
  live, the client went through Clerk's hosted pages and ended on Clerk's
  developer dashboard, which no client should ever see.) Sign-in is our own
  `/sign-in` page too, and the header no longer offers a public "Sign up".
- **Nothing new in our database.** Clerk keeps the invitations. On the
  invited person's first request our API creates their user as before, with
  the `client` role; `public_metadata.role = "client"` records the intent in
  Clerk too.
- **Clerk's "Restricted" sign-up mode** closes the public door: only invited
  emails can create an account. It's a dashboard setting, so the owner
  switches it on: Clerk Dashboard → Configure → Restrictions → Sign-up mode
  → Restricted.
- Clerk's errors (e.g. "already invited") are shown to the team as Clerk
  wrote them; Clerk being unreachable gets a plain "try again".

## Consequences

- No more strangers using our AI quota; every client is someone we chose.
- Team members are still made admins with `manage.py set_role` (ADR 0007).
- Invitations aren't in the project audit log, because they belong to no
  project yet; Clerk's dashboard keeps their history.
