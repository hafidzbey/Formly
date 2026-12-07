const TOKEN_KEY = 'formly_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...options, headers });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new Error(
      (data && (data.error as string)) || `Request failed (${res.status})`
    );
  }
  return data as T;
}

// --- Types ---
export type QuestionType =
  | 'text'
  | 'paragraph'
  | 'choice'
  | 'dropdown'
  | 'rating'
  | 'checkbox';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  createdAt: string;
}

export interface FormSummary {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  slug: string;
  acceptResponses: boolean;
  responseCount: number;
  createdAt: string;
}

export interface Question {
  id: string;
  formId?: string;
  type: QuestionType;
  label: string;
  helpText: string;
  required: boolean;
  options: string[];
  position?: number;
}

export interface PublicForm {
  form: {
    id: string;
    title: string;
    description: string;
    acceptResponses: boolean;
  };
  questions: Question[];
}

export interface Analytics {
  totalResponses: number;
  perQuestion: {
    question: Question;
    counts: { option: string; count: number }[];
  }[];
  ratingAverages: { questionId: string; avg: number }[];
}

export interface Overview {
  totals: {
    forms: number;
    responses: number;
    openForms: number;
    responses7d: number;
  };
  responsesByDay: { date: string; count: number }[];
  topForms: { title: string; responses: number }[];
}

export const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'choice', label: 'Multiple choice' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'rating', label: 'Rating (1-5)' },
];

export const PIE_COLORS = [
  '#d946ef',
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#3b82f6',
  '#ef4444',
  '#a855f7',
  '#14b8a6',
];

export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  me: () => request<{ user: User }>('/auth/me'),

  listForms: () => request<{ forms: FormSummary[] }>('/forms'),
  overview: () => request<Overview>('/forms/overview'),
  createForm: (body: { title: string; description?: string }) =>
    request<{ form: FormSummary }>('/forms', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getForm: (id: string) =>
    request<{ form: FormSummary; questions: Question[] }>(`/forms/${id}`),
  updateForm: (
    id: string,
    body: Partial<{ title: string; description: string; acceptResponses: boolean }>
  ) =>
    request<{ form: FormSummary }>(`/forms/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteForm: (id: string) =>
    request<{ deleted: string }>(`/forms/${id}`, { method: 'DELETE' }),
  addQuestion: (
    id: string,
    body: {
      type: QuestionType;
      label: string;
      helpText?: string;
      required?: boolean;
      options?: string[];
    }
  ) =>
    request<{ question: Question }>(`/forms/${id}/questions`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteQuestion: (formId: string, questionId: string) =>
    request<{ deleted: string }>(
      `/forms/${formId}/questions/${questionId}`,
      { method: 'DELETE' }
    ),
  analytics: (id: string) => request<Analytics>(`/forms/${id}/analytics`),

  // Public (no auth)
  getPublicForm: (slug: string) =>
    request<PublicForm>(`/public/${slug}`),
  submitResponse: (
    slug: string,
    answers: { questionId: string; value: string | number | string[] }[]
  ) =>
    request<{ submitted: boolean }>(`/public/${slug}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),
};
