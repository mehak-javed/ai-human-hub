"""Record a finished weekly backup (P5). Called by the backup workflow."""

from django.core.management.base import BaseCommand, CommandError

from projects.models import BackupRecord


class Command(BaseCommand):
    help = "Record that an encrypted database backup was made and uploaded."

    def add_arguments(self, parser):
        parser.add_argument("--name", required=True)
        parser.add_argument("--size", type=int, required=True, help="Size of the encrypted file in bytes.")
        parser.add_argument("--sha256", required=True)
        parser.add_argument("--run-url", default="")

    def handle(self, *args, **options):
        digest = options["sha256"].lower()
        if len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest):
            raise CommandError("--sha256 must be a 64-character hex digest.")
        if options["size"] <= 0:
            raise CommandError("--size must be positive: an empty backup is not a backup.")
        BackupRecord.objects.create(
            name=options["name"], size_bytes=options["size"], sha256=digest, run_url=options["run_url"]
        )
        self.stdout.write(f"Recorded backup {options['name']} ({options['size']} bytes).")
