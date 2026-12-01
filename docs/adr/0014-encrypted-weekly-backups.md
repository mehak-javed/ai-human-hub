# ADR 0014: Weekly backups, locked with the owner's key, kept by GitHub Actions

## Status

Accepted (2026-12-01)

## Context

P5 asks for a weekly SQL export, never more than 8 days old. A backup holds
every client's transcripts and stories, and our repository is public: GitHub
Actions artifacts of a public repo can be downloaded by any signed-in GitHub
user. We have no paid storage.

## Decision

- **GitHub Actions does it, on a schedule** (Sundays), the same way as the
  retention clean-up and the AI queue: free, and no server to keep awake.
- **`pg_dump --format=custom`** with the Postgres 18 client (same major
  version as Neon), then **`pg_restore --list`** must find table data, so a
  broken dump fails the job instead of being kept.
- **Locked with age, using the owner's public key** committed in
  `.github/backup-recipients.txt`. Public-key encryption means the job never
  holds anything that can open a backup, and neither does GitHub; only the
  owner's private key, kept off GitHub, can. The unlocked dump is shredded
  on the runner.
- **Kept 90 days** as an artifact (GitHub's maximum), so about 13 weekly
  copies.
- **Recorded in the app** (`BackupRecord`: name, size, SHA-256, run link) by
  `manage.py record_backup`; the team dashboard shows the newest backup's
  age and warns from 8 days, which is P5's test.
- The job does nothing until both the `PROD_DATABASE_URL` secret and a public
  key exist.

## Consequences

- No new service or cost; restoring needs only `age` and `pg_restore`
  (docs/backups.md), into a new Neon branch first.
- If the owner loses the private key, the backups can't be opened: the setup
  guide says to keep it in a password manager.
- Locked backups are still downloadable by signed-in GitHub users (size and
  dates are visible), but their contents are not readable.
- Another copy of client data now exists for up to 90 days; the privacy
  notice's retention wording should mention it.
