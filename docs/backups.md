# Weekly database backups (P5)

Every Sunday at 02:30 UTC, `.github/workflows/backup.yml`:

1. copies the production database with `pg_dump` (Postgres 18 client),
2. checks the copy can be read back (`pg_restore --list`, at least one table),
3. locks it with the owner's **public** age key and deletes the unlocked copy,
4. keeps the locked file for **90 days** as a GitHub Actions artifact,
5. records it, so the team dashboard shows "Last backup: N days ago" and
   warns when it's 8 days or older.

Only the matching **private** key can open a backup. Because the repo is
public, anyone signed in to GitHub could download the locked file, but it is
unreadable without that key; GitHub and the app can't open it either.

Neon's own restore history (a short window on the free plan) is a second
safety net for mistakes made in the last hours.

## One-time setup (owner)

1. Install the tools on your Mac:

   ```bash
   brew install age libpq
   ```

2. Make your key pair. Keep the file somewhere safe and backed up (for
   example in your password manager). **If it's lost, the backups can't be
   opened.**

   ```bash
   age-keygen -o ~/Documents/ai-human-hub-backup-key.txt
   ```

   It prints `Public key: age1…`. That line is safe to share: it can only
   lock backups.

3. Put the public key (the `age1…` part) on a new line in
   `.github/backup-recipients.txt` and commit it.
4. Add the production database URL as a repository secret: GitHub → repo
   **Settings → Secrets and variables → Actions → New repository secret**,
   name `PROD_DATABASE_URL`, value from Neon (**Connect**, `production`
   branch, pooling off). This also switches on the daily retention clean-up.
5. Run the first backup now: **Actions → Weekly backup → Run workflow**.

## Restoring

1. GitHub → **Actions → Weekly backup** → pick a run → download the
   artifact (a zip containing `ai-human-hub-YYYY-MM-DD.dump.age`) and unzip it.
2. Unlock it with your private key:

   ```bash
   age --decrypt -i ~/Documents/ai-human-hub-backup-key.txt \
     -o backup.dump ai-human-hub-YYYY-MM-DD.dump.age
   ```

3. Check what's inside without touching any database:

   ```bash
   "$(brew --prefix libpq)/bin/pg_restore" --list backup.dump | head
   ```

4. Restore into a **new, empty** Neon branch first (Neon → Branches → New
   branch, empty), never straight over production:

   ```bash
   "$(brew --prefix libpq)/bin/pg_restore" --no-owner --no-privileges \
     --dbname "<the new branch's connection string>" backup.dump
   ```

5. Check the app against that branch, then point Render's `DATABASE_URL` at
   it (or copy the rows you need). Delete `backup.dump` when done: it holds
   client data unlocked.
