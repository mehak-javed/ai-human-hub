"""Run requests saved while the AI was busy (N3). Same as the scheduled call."""

from django.core.management.base import BaseCommand

from projects.ai_queue import process_queue


class Command(BaseCommand):
    help = "Finish AI requests that were saved because every AI provider was busy."

    def add_arguments(self, parser):
        parser.add_argument("--seconds", type=float, default=600, help="Stop starting new jobs after this long.")

    def handle(self, *args, **options):
        counts = process_queue(time_budget=options["seconds"])
        self.stdout.write(", ".join(f"{name}: {count}" for name, count in counts.items()))
