"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ApiError, createProject, PROJECT_TYPES, type ProjectType } from "@/lib/api";

type FieldErrors = Partial<Record<"name" | "project_type" | "consent", string[]>>;

export function NewProjectForm() {
  const { getToken } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [projectType, setProjectType] = useState<ProjectType>("website");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError(null);
    // Friendly checks first, so people aren't shown the server's wording.
    const missing: FieldErrors = {};
    if (!name.trim()) missing.name = ["Please give your project a name, for example \"Bakery website\"."];
    if (!consent) missing.consent = ["Please tick the box to agree before we start."];
    if (missing.name || missing.consent) {
      setErrors(missing);
      return;
    }
    setSubmitting(true);

    try {
      const token = await getToken();
      if (!token) {
        setFormError("Your session has expired. Please sign in again.");
        return;
      }
      const project = await createProject(token, { name: name.trim(), project_type: projectType, consent });
      router.push(`/projects/${project.id}`);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 400) {
        setErrors(error.body as FieldErrors);
      } else {
        setFormError("Something went wrong on our side. Please try again in a moment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card flex flex-col gap-6 p-6 sm:p-8" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="font-medium">
          Project name
        </label>
        <input
          id="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={120}
          required
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "name-error" : undefined}
          className="field"
        />
        {errors.name && (
          <p id="name-error" className="text-sm text-danger">
            {errors.name.join(" ")}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="project_type" className="font-medium">
          What are we building?
        </label>
        <select
          id="project_type"
          value={projectType}
          onChange={(event) => setProjectType(event.target.value as ProjectType)}
          className="field"
        >
          {Object.entries(PROJECT_TYPES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {errors.project_type && (
          <p className="text-sm text-danger">{errors.project_type.join(" ")}</p>
        )}
      </div>

      <fieldset className="flex flex-col gap-3 rounded-xl bg-surface-2 p-5">
        <legend className="float-left mb-1 font-semibold">Before you record</legend>
        <ul className="list-disc pl-5 text-sm text-ink-2">
          <li>Your voice recording is turned into text and the audio is deleted straight away.</li>
          <li>Names, emails, phone numbers and addresses are hidden before any AI sees the text.</li>
          <li>We keep the text and your approved plan for up to 12 months.</li>
          <li>You can delete your project and all its data yourself, at any time.</li>
        </ul>
        <p className="text-sm">
          <Link href="/privacy" className="font-medium text-brand underline-offset-4 hover:underline" target="_blank">
            Read our full privacy notice
          </Link>
        </p>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            aria-describedby={errors.consent ? "consent-error" : undefined}
            className="mt-1 h-4 w-4 accent-brand"
          />
          <span>I have read this notice and agree to my voice being recorded and transcribed.</span>
        </label>
        {errors.consent && (
          <p id="consent-error" className="text-sm text-danger">
            {errors.consent.join(" ")}
          </p>
        )}
      </fieldset>

      {formError && (
        <p role="alert" className="text-sm text-danger">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="btn btn-primary w-fit px-6"
      >
        {submitting ? "Creating…" : "Start project"}
      </button>
    </form>
  );
}