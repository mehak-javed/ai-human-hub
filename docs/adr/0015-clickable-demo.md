# ADR 0015: Clients see their plan as a clickable demo before approving it

## Status

Accepted (2026-12-29)

## Context

Clients approve a list of user stories, but many can't picture a website
or an app from sentences. A sketch they can click through shows
misunderstandings before anything is built (AI8, C12).

## Decision

- **The AI picks blocks, never code.** It answers with 2 to 6 screens made
  of seven kinds of block (banner, cards, list, form, numbers, choices,
  text), checked by a JSON schema and then by Pydantic. Our own React
  components draw them, so an answer can't put a script or a link in the
  page.
- **Every screen names the stories it shows.** Clicking a feature opens its
  screen. A story the AI didn't draw is listed as "not in this demo".
- **A random look per project.** The server picks one of eight themes, one
  the client's other projects don't use while any is left. A theme changes
  the font, corners, menu and banner as well as the colours. The AI has no
  part in this, so "Try another look" is instant and free.
- **Drawn when the client asks**, not automatically: many won't need it, and
  the data model is already being written at that moment.
- **Groq first, Workers AI as the backup**, the other way round from our
  other calls. In our samples Groq took about 4 seconds and Workers AI 12 to
  23, close to our 25-second timeout.
- **Only masked text is sent**, and the project's name is not: the browser
  adds it. If the AI copies a masking tag, it becomes an invented example.
- **Changes only during the client's review.** After approval the demo is
  read-only. The team sees it too.

## Consequences

- The demo is a sketch with invented examples, and the page says so. The
  approved stories remain what gets built; the demo is not sent to GitHub.
- Editing the stories doesn't redraw the demo. New stories show as "not in
  this demo" until the client asks for an update.
- One more AI call per demo, limited to 10 an hour for each user.
- A new theme goes in two files; a test fails if they don't match.
