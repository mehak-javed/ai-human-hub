const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** An error response from the API, with Django REST Framework's error body. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown,
  ) {
    super(`API request failed with status ${status}`);
    this.name = "ApiError";
  }
}

/**
 * N3: the AI was busy, so the API saved the request to finish later (202).
 * Nothing changed yet; `message` tells the client what happens next.
 */
export class QueuedForLater extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QueuedForLater";
  }
}

async function request<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    cache: "no-store",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      // JSON bodies are strings. For FormData (file uploads) the browser sets
      // the multipart Content-Type itself.
      ...(typeof rest.body === "string" ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, body);
  }
  if (response.status === 202) {
    const body = (await response.json().catch(() => null)) as { detail?: string } | null;
    throw new QueuedForLater(body?.detail ?? "Our AI is busy, so we've saved your request for later.");
  }
  // 204 No Content (e.g. after a delete) has no body to read.
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export type HealthResponse = {
  status: string;
};

export type Me = {
  id: number;
  clerk_id: string;
  role: "client" | "admin";
  email: string;
  name: string;
};

export const PROJECT_TYPES = {
  website: "Website",
  app: "App",
  dashboard: "Dashboard",
  other: "Other",
} as const;

export type ProjectType = keyof typeof PROJECT_TYPES;

// Labels as the client sees them.
export const PROJECT_STATUSES = {
  interviewing: "Interview in progress",
  awaiting_client: "Ready for your review",
  awaiting_admin: "Approved, with our team",
  sent_to_github: "Sent to the developers",
} as const;

export type ProjectStatus = keyof typeof PROJECT_STATUSES;

/** C10: features done (GitHub issue closed) versus total, once sent to GitHub. */
export type Progress = {
  done: number;
  total: number;
  /** When issue states were last read from GitHub; webhooks update them in between. */
  synced_at: string | null;
};

export type Project = {
  id: number;
  name: string;
  project_type: ProjectType;
  status: ProjectStatus;
  consent_given_at: string;
  consent_version: string;
  approved_at: string | null;
  progress: Progress | null;
  /** N3: requests saved while the AI was busy, e.g. "Writing your stories". */
  waiting_for_ai: string[];
  created_at: string;
};

export type Transcript = {
  id: number;
  text: string;
  /** The same text with personal data replaced by tags; what the AI sees. */
  masked_text: string;
  provider: string;
  duration_seconds: number | null;
  created_at: string;
};

export const QUESTION_TOPICS = {
  users: "Who will use it",
  roles: "Kinds of users",
  features: "What it must do",
  data: "Information it keeps",
  payments: "Payments",
  login: "Signing in",
  deadlines: "Dates and deadlines",
} as const;

/** A question the AI asks to fill a gap in the client's explanation. */
export type FollowUpQuestion = {
  id: number;
  topic: keyof typeof QUESTION_TOPICS;
  question: string;
  status: "open" | "answered" | "not_sure";
  answer: string;
  /** The answer with personal data replaced by tags; what the AI sees. */
  masked_answer: string;
  answered_at: string | null;
};

export const STORY_PRIORITIES = {
  must: "Must have",
  should: "Should have",
  nice: "Nice to have",
} as const;

export type StoryPriority = keyof typeof STORY_PRIORITIES;

/** The parts of a story the client can write. */
export type StoryInput = {
  role: string;
  goal: string;
  reason: string;
  acceptance_criteria: string[];
  priority: StoryPriority;
};

/** "As a [role], I want to [goal], so that [reason]." */
export type UserStory = StoryInput & {
  id: number;
  provider: string;
  origin: "ai" | "client" | "admin";
  client_edited: boolean;
  github_issue_number: number | null;
  /** The story's GitHub issue is closed: this feature is built. */
  github_issue_closed: boolean;
  created_at: string;
};

export type NewProject = {
  name: string;
  project_type: ProjectType;
  consent: boolean;
};

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return request<HealthResponse>("/api/health/", { signal });
}

export function getMe(token: string, signal?: AbortSignal): Promise<Me> {
  return request<Me>("/api/me/", { token, signal });
}

export function listProjects(token: string, signal?: AbortSignal): Promise<Project[]> {
  return request<Project[]>("/api/projects/", { token, signal });
}

export function getProject(token: string, id: string, signal?: AbortSignal): Promise<Project> {
  return request<Project>(`/api/projects/${encodeURIComponent(id)}/`, { token, signal });
}

export function createProject(token: string, project: NewProject): Promise<Project> {
  return request<Project>("/api/projects/", {
    token,
    method: "POST",
    body: JSON.stringify(project),
  });
}

export function listTranscripts(
  token: string,
  projectId: number,
  signal?: AbortSignal,
): Promise<Transcript[]> {
  return request<Transcript[]>(`/api/projects/${projectId}/transcripts/`, { token, signal });
}

export function uploadRecording(token: string, projectId: number, audio: Blob): Promise<Transcript> {
  const extension = audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("audio", audio, `recording.${extension}`);
  return request<Transcript>(`/api/projects/${projectId}/transcripts/`, {
    token,
    method: "POST",
    body: form,
  });
}

/** Delete the project and everything in it (C11). Can't be undone. */
export function deleteProject(token: string, projectId: number): Promise<void> {
  return request<void>(`/api/projects/${projectId}/`, { token, method: "DELETE" });
}

/** The approved requirements as a Markdown file, and its suggested name (P4). */
export async function downloadRequirements(
  token: string,
  projectId: number,
): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(`${API_URL}/api/projects/${projectId}/export/`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, body);
  }
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "requirements.md";
  return { blob: await response.blob(), filename };
}

export function listStories(token: string, projectId: number, signal?: AbortSignal): Promise<UserStory[]> {
  return request<UserStory[]>(`/api/projects/${projectId}/stories/`, { token, signal });
}

export function writeStories(token: string, projectId: number): Promise<UserStory[]> {
  return request<UserStory[]>(`/api/projects/${projectId}/stories/`, { token, method: "POST" });
}

export function listQuestions(
  token: string,
  projectId: number,
  signal?: AbortSignal,
): Promise<FollowUpQuestion[]> {
  return request<FollowUpQuestion[]>(`/api/projects/${projectId}/questions/`, { token, signal });
}

export function askQuestions(token: string, projectId: number): Promise<FollowUpQuestion[]> {
  return request<FollowUpQuestion[]>(`/api/projects/${projectId}/questions/`, { token, method: "POST" });
}

/** Answer by text, or pass `null` for "Not sure". */
export function answerQuestion(
  token: string,
  projectId: number,
  questionId: number,
  answer: string | null,
): Promise<FollowUpQuestion> {
  return request<FollowUpQuestion>(`/api/projects/${projectId}/questions/${questionId}/answer/`, {
    token,
    method: "POST",
    body: JSON.stringify(answer === null ? { not_sure: true } : { answer }),
  });
}

export function answerQuestionByVoice(
  token: string,
  projectId: number,
  questionId: number,
  audio: Blob,
): Promise<FollowUpQuestion> {
  const extension = audio.type.includes("mp4") ? "mp4" : audio.type.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("audio", audio, `answer.${extension}`);
  return request<FollowUpQuestion>(`/api/projects/${projectId}/questions/${questionId}/answer/`, {
    token,
    method: "POST",
    body: form,
  });
}

export function editStory(
  token: string,
  projectId: number,
  storyId: number,
  changes: Partial<StoryInput>,
): Promise<UserStory> {
  return request<UserStory>(`/api/projects/${projectId}/stories/${storyId}/`, {
    token,
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function removeStory(token: string, projectId: number, storyId: number): Promise<void> {
  return request<void>(`/api/projects/${projectId}/stories/${storyId}/`, { token, method: "DELETE" });
}

export function addStory(token: string, projectId: number, story: StoryInput): Promise<UserStory> {
  return request<UserStory>(`/api/projects/${projectId}/stories/add/`, {
    token,
    method: "POST",
    body: JSON.stringify(story),
  });
}

/** Ask the AI to rewrite all the stories, following the client's note. */
export function reviseStories(token: string, projectId: number, note: string): Promise<UserStory[]> {
  return request<UserStory[]>(`/api/projects/${projectId}/stories/revise/`, {
    token,
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

/** AI5: one kind of thing the system keeps, e.g. "Order". */
export type DataEntity = {
  name: string;
  description: string;
  fields: { name: string; type: string; required: boolean; note: string }[];
};

export type DataModel = {
  entities: DataEntity[];
  relationships: { from_entity: string; to_entity: string; kind: string; description: string }[];
  /** "Each Customer has many Order records." */
  relationship_sentences: string[];
  /** Field type → its label, e.g. "date_time" → "Date and time". */
  field_types: Record<string, string>;
  provider: string;
  /** Set when the client approved; the summary is then locked. */
  confirmed_at: string | null;
  updated_at: string;
};

export function getDataModel(
  token: string,
  projectId: number,
  signal?: AbortSignal,
): Promise<{ data_model: DataModel | null }> {
  return request(`/api/projects/${projectId}/data-model/`, { token, signal });
}

/** Have the AI write the data summary, or change it following `note`. */
export function writeDataModel(
  token: string,
  projectId: number,
  note = "",
): Promise<{ data_model: DataModel }> {
  return request(`/api/projects/${projectId}/data-model/`, {
    token,
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

/** AI8: one block on a demo screen. Fields a kind doesn't use are empty. */
export type DemoSection = {
  kind: "banner" | "cards" | "list" | "form" | "numbers" | "choices" | "text";
  title: string;
  text: string;
  items: { title: string; detail: string; tag: string }[];
  button: string;
  /** The name of the screen the button opens, or "". */
  goes_to: string;
};

export type DemoScreen = { name: string; summary: string; story_ids: number[]; sections: DemoSection[] };

/** AI8: a clickable sketch of the client's app, with invented examples. */
export type Demo = {
  screens: DemoScreen[];
  theme: string;
  /** Every feature in the plan, and the first screen that shows it (null: not drawn yet). */
  features: { story_id: number; goal: string; screen: number | null }[];
  updated_at: string;
};

export function getDemo(token: string, projectId: number, signal?: AbortSignal): Promise<{ demo: Demo | null }> {
  return request(`/api/projects/${projectId}/demo/`, { token, signal });
}

/** Have the AI draw the demo, or change it following `note`. */
export function drawDemo(token: string, projectId: number, note = ""): Promise<{ demo: Demo }> {
  return request(`/api/projects/${projectId}/demo/`, { token, method: "POST", body: JSON.stringify({ note }) });
}

/** Give the demo another look. Doesn't use the AI. */
export function setDemoTheme(token: string, projectId: number, theme: string): Promise<{ demo: Demo }> {
  return request(`/api/projects/${projectId}/demo/`, { token, method: "PATCH", body: JSON.stringify({ theme }) });
}

export function approveStories(token: string, projectId: number): Promise<Project> {
  return request<Project>(`/api/projects/${projectId}/approve/`, { token, method: "POST" });
}

// --- Our team's review (admin role only) ------------------------------------

export type AdminProject = {
  id: number;
  name: string;
  project_type: ProjectType;
  status: ProjectStatus;
  client: { id: number; email: string; name: string };
  story_count: number;
  /** The connected private repository, as "owner/name", or "". */
  github_repo: string;
  approved_at: string | null;
  sent_to_github_at: string | null;
  created_at: string;
};

export type GitHubPush = {
  id: number;
  repo: string;
  status: "running" | "succeeded" | "failed";
  issues_created: number;
  issues_updated: number;
  commit_url: string;
  error: string;
  pushed_by: string;
  started_at: string;
  finished_at: string | null;
};

export type StoryChange = {
  id: number;
  action: "edit" | "reject" | "merge" | "split";
  changed_by: string;
  before: StoryInput[];
  after: StoryInput[];
  note: string;
  created_at: string;
};

export type AdminProjectDetail = AdminProject & {
  /** The client's words with personal data hidden; the team never sees the raw text. */
  masked_transcripts: string[];
  answers: { question: string; answer: string }[];
  stories: UserStory[];
  changes: StoryChange[];
  pushes: GitHubPush[];
  github: { configured: boolean; install_url: string };
  progress: Progress | null;
  data_model: DataModel | null;
  demo: Demo | null;
};

export function listAdminProjects(
  token: string,
  filters: { status?: string; client?: string },
  signal?: AbortSignal,
): Promise<AdminProject[]> {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value) as [string, string][]);
  return request<AdminProject[]>(`/api/admin/projects/?${query}`, { token, signal });
}

export function getAdminProject(token: string, id: string, signal?: AbortSignal): Promise<AdminProjectDetail> {
  return request<AdminProjectDetail>(`/api/admin/projects/${encodeURIComponent(id)}/`, { token, signal });
}

export function adminEditStory(
  token: string,
  projectId: number,
  storyId: number,
  changes: Partial<StoryInput>,
): Promise<UserStory> {
  return request<UserStory>(`/api/admin/projects/${projectId}/stories/${storyId}/`, {
    token,
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function adminRejectStory(token: string, projectId: number, storyId: number, reason: string): Promise<void> {
  return request<void>(`/api/admin/projects/${projectId}/stories/${storyId}/reject/`, {
    token,
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export function adminMergeStories(
  token: string,
  projectId: number,
  storyIds: number[],
  story: StoryInput,
): Promise<UserStory> {
  return request<UserStory>(`/api/admin/projects/${projectId}/stories/merge/`, {
    token,
    method: "POST",
    body: JSON.stringify({ story_ids: storyIds, story }),
  });
}

export function adminSplitStory(
  token: string,
  projectId: number,
  storyId: number,
  stories: StoryInput[],
): Promise<UserStory[]> {
  return request<UserStory[]>(`/api/admin/projects/${projectId}/stories/${storyId}/split/`, {
    token,
    method: "POST",
    body: JSON.stringify({ stories }),
  });
}

/** Link a project to a private repo; the API tests the connection first. */
export function connectGitHubRepo(
  token: string,
  projectId: number,
  repo: string,
): Promise<{ repo: string; url: string }> {
  return request(`/api/admin/projects/${projectId}/github/`, {
    token,
    method: "POST",
    body: JSON.stringify({ repo }),
  });
}

export type SendResult = { push: GitHubPush; status: ProjectStatus };

/** Send the stories to GitHub. A failed push comes back as ApiError 502 with a SendResult body. */
export function sendToGitHub(token: string, projectId: number): Promise<SendResult> {
  return request<SendResult>(`/api/admin/projects/${projectId}/send/`, { token, method: "POST" });
}

// --- The team's dashboard (A2, A7, A9, AI7) ---------------------------------

export type Dashboard = {
  overview: {
    active_clients: number;
    interviews_this_week: number;
    stories_created: number;
    issues_pushed: number;
  };
  interviews_by_week: { week: string; count: number }[];
  stories_by_priority: { priority: StoryPriority; count: number }[];
  projects_by_client: { client: string; total: number; by_status: Record<ProjectStatus, number> }[];
  ai_quality: {
    ai_stories: number;
    accepted_unchanged: number;
    edited_by_client: number;
    edited_by_team: number;
    removed_by_team: number;
    acceptance_rate: number | null;
  };
  ai_usage: {
    workers_ai_daily_neurons: number;
    warning_share: number;
    days: { day: string; workers_ai_neurons: number; groq_calls: number }[];
    groq_today: {
      feature: string;
      calls: number;
      request_limit: number | null;
      requests_remaining: number | null;
    }[];
    warnings: string[];
  };
  /** P5: the newest weekly backup, and a warning if there's none or it's old. */
  backups: {
    last_at: string | null;
    age_days: number | null;
    size_bytes?: number;
    run_url?: string;
    warning: string | null;
  };
};

/** A8: one entry in the team's audit log. Holds no client words, only counts and IDs. */
export type AuditEntry = {
  id: string;
  at: string;
  project_id: number;
  /** null once the project is deleted: the deletion record keeps no name. */
  project_name: string | null;
  actor: "client" | "team" | "ai" | "github" | "system";
  /** The person who did it; "" when it was the AI, GitHub or the client's deletion. */
  who: string;
  action: string;
  label: string;
  detail: string;
};

export type AuditPage = {
  events: AuditEntry[];
  /** Pass as `before` for the next, older page; null on the last page. */
  next: string | null;
  projects: { id: number; name: string }[];
};

export function getAuditLog(
  token: string,
  filters: { project?: string; before?: string },
  signal?: AbortSignal,
): Promise<AuditPage> {
  const params = new URLSearchParams();
  if (filters.project) params.set("project", filters.project);
  if (filters.before) params.set("before", filters.before);
  const query = params.size ? `?${params}` : "";
  return request<AuditPage>(`/api/admin/audit/${query}`, { token, signal });
}

/** A1: a Clerk invitation the client hasn't accepted yet. */
export type Invitation = {
  id: string;
  email: string;
  status: string;
  created_at: string;
  expires_at: string | null;
};

export function listInvitations(token: string, signal?: AbortSignal): Promise<{ invitations: Invitation[] }> {
  return request("/api/admin/invitations/", { token, signal });
}

export function inviteClient(token: string, email: string): Promise<Invitation> {
  return request("/api/admin/invitations/", { token, method: "POST", body: JSON.stringify({ email }) });
}

export function revokeInvitation(token: string, id: string): Promise<void> {
  return request(`/api/admin/invitations/${encodeURIComponent(id)}/revoke/`, { token, method: "POST" });
}

/** A message for the signed-in person, e.g. "Our team approved your plan". */
export type Notification = {
  id: number;
  kind: "approved" | "built";
  title: string;
  body: string;
  project_id: number;
  created_at: string;
  read: boolean;
};

export function getNotifications(
  token: string,
  signal?: AbortSignal,
): Promise<{ unread: number; notifications: Notification[] }> {
  return request("/api/notifications/", { token, signal });
}

export function markNotificationsRead(token: string): Promise<{ marked: number }> {
  return request("/api/notifications/read/", { token, method: "POST" });
}

export function getDashboard(token: string, signal?: AbortSignal): Promise<Dashboard> {
  return request<Dashboard>("/api/admin/dashboard/", { token, signal });
}
