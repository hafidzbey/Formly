import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  api,
  QUESTION_TYPES,
  type FormSummary,
  type Question,
  type QuestionType,
} from '../lib/api';

export default function FormEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormSummary | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [qType, setQType] = useState<QuestionType>('text');
  const [qLabel, setQLabel] = useState('');
  const [qRequired, setQRequired] = useState(false);
  const [qOptions, setQOptions] = useState('Option 1, Option 2');

  const loadAll = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.getForm(id);
      setForm(data.form);
      setQuestions(data.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load form.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadAll();
  }, [id, loadAll]);

  const needsOptions = qType === 'choice' || qType === 'dropdown' || qType === 'checkbox';

  async function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!id) return;
    setError('');
    try {
      const options = needsOptions
        ? qOptions.split(',').map((o) => o.trim()).filter(Boolean)
        : [];
      const { question } = await api.addQuestion(id, {
        type: qType,
        label: qLabel.trim(),
        required: qRequired,
        options,
      });
      setQuestions((prev) => [...prev, question]);
      setQLabel('');
      setQRequired(false);
      setQOptions('Option 1, Option 2');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add question.');
    }
  }

  async function deleteQuestion(questionId: string) {
    if (!id) return;
    try {
      await api.deleteQuestion(id, questionId);
      setQuestions((prev) => prev.filter((q) => q.id !== questionId));
    } catch {
      setError('Failed to delete question.');
    }
  }

  async function toggleAccept() {
    if (!form) return;
    try {
      const { form: updated } = await api.updateForm(form.id, {
        acceptResponses: !form.acceptResponses,
      });
      setForm(updated);
    } catch {
      setError('Failed to update form.');
    }
  }

  function copyLink() {
    if (!form) return;
    navigator.clipboard.writeText(`${window.location.origin}/f/${form.slug}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading form…
      </div>
    );
  }

  if (!form) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <h1 className="font-display text-2xl font-bold text-gray-900">
          Form not found
        </h1>
        <Link to="/dashboard" className="text-brand-600 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="rounded-xl px-2 py-1 text-gray-400 hover:text-gray-700"
              aria-label="Back"
            >
              ←
            </button>
            <div>
              <h1 className="font-display text-xl font-bold text-gray-900">
                {form.title}
              </h1>
              {form.description && (
                <p className="text-sm text-gray-500">{form.description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <button
              onClick={toggleAccept}
              className={`rounded-xl px-3 py-2 font-medium ${
                form.acceptResponses
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              {form.acceptResponses ? '● Accepting' : '○ Closed'}
            </button>
            <Link
              to={`/form/${form.id}/results`}
              className="rounded-xl border border-gray-200 px-3 py-2 font-medium text-gray-700 hover:border-brand-300"
            >
              📊 Results
            </Link>
            <button
              onClick={copyLink}
              className="rounded-xl bg-brand-500 px-3 py-2 font-semibold text-white hover:bg-brand-600"
            >
              {copied ? 'Copied!' : 'Copy link'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Public link preview */}
        <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <span className="text-sm text-gray-500">Public link</span>
              <div className="truncate font-mono text-sm text-gray-800">
                {window.location.origin}/f/{form.slug}
              </div>
            </div>
            <a
              href={`/f/${form.slug}`}
              target="_blank"
              rel="noreferrer"
              className="self-start rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:border-brand-300"
            >
              Preview ↗
            </a>
          </div>
        </div>

        {/* Questions */}
        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-gray-900">
              Questions ({questions.length})
            </h2>
            <button
              onClick={() => setShowAdd((v) => !v)}
              className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
            >
              {showAdd ? 'Cancel' : '+ Add question'}
            </button>
          </div>

          {showAdd && (
            <form
              onSubmit={addQuestion}
              className="mt-4 space-y-3 rounded-2xl border border-gray-200 bg-gray-50 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={qType}
                  onChange={(e) => setQType(e.target.value as QuestionType)}
                  className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
                >
                  {QUESTION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={qLabel}
                  onChange={(e) => setQLabel(e.target.value)}
                  placeholder="Question label"
                  className="rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
                />
              </div>
              {needsOptions && (
                <input
                  value={qOptions}
                  onChange={(e) => setQOptions(e.target.value)}
                  placeholder="Options, comma separated"
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
                />
              )}
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={qRequired}
                  onChange={(e) => setQRequired(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                />
                Required
              </label>
              <button
                type="submit"
                className="rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
              >
                Add question
              </button>
            </form>
          )}

          <ol className="mt-5 space-y-3">
            {questions.length === 0 && (
              <li className="rounded-2xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
                No questions yet. Add your first one!
              </li>
            )}
            {questions.map((q, idx) => (
              <li
                key={q.id}
                className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50/50 p-4"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-bold text-gray-600">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-gray-900">
                    {q.label}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="type-badge">{q.type}</span>
                    {q.required && (
                      <span className="text-xs text-red-500">required</span>
                    )}
                    {q.options.length > 0 && (
                      <span className="text-xs text-gray-500">
                        {q.options.length} options
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => deleteQuestion(q.id)}
                  className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50"
                >
                  Delete
                </button>
              </li>
            ))}
          </ol>
        </div>
      </main>
    </div>
  );
}
