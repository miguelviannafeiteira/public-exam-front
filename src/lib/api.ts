export interface Subject {
  _id: string;
  name: string;
  durationMinutes: number;
  elapsedSeconds: number;
  effectiveElapsedSeconds: number;
  remainingSeconds: number;
  totalSeconds: number;
  isRunning: boolean;
  lastStartedAt: string | null;
  order: number;
  color: string;
  notes: string;
  completedCycles: number;
  totalStudiedSeconds: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectsPayload {
  serverTime: string;
  subjects: Subject[];
  rotatedSubjectName?: string;
  alreadyRotated?: boolean;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Erro na requisição (${res.status})`);
  }

  return data as T;
}

export const studyApi = {
  listSubjects: () => request<SubjectsPayload>("/subjects"),

  createSubject: (payload: {
    name: string;
    durationMinutes: number;
    color?: string;
    notes?: string;
  }) =>
    request<SubjectsPayload>("/subjects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateSubject: (
    id: string,
    payload: {
      name?: string;
      durationMinutes?: number;
      color?: string;
      notes?: string;
    }
  ) =>
    request<SubjectsPayload>(`/subjects/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteSubject: (id: string) =>
    request<SubjectsPayload>(`/subjects/${id}`, {
      method: "DELETE",
    }),

  startTimer: (subjectId?: string) =>
    request<SubjectsPayload>("/subjects/timer/start", {
      method: "POST",
      body: JSON.stringify({ subjectId }),
    }),

  pauseTimer: () =>
    request<SubjectsPayload>("/subjects/timer/pause", {
      method: "POST",
    }),

  completeCurrentSubject: (subjectId?: string) =>
    request<SubjectsPayload>("/subjects/timer/complete", {
      method: "POST",
      body: JSON.stringify({ subjectId }),
    }),

  resetCurrentTimer: () =>
    request<SubjectsPayload>("/subjects/timer/reset", {
      method: "POST",
    }),

  moveSubject: (id: string, direction: "up" | "down" | "top") =>
    request<SubjectsPayload>(`/subjects/${id}/move`, {
      method: "POST",
      body: JSON.stringify({ direction }),
    }),

  reorderSubjects: (orderedIds: string[]) =>
    request<SubjectsPayload>("/subjects/reorder", {
      method: "PUT",
      body: JSON.stringify({ orderedIds }),
    }),
};
