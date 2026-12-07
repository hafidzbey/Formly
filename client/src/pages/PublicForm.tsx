import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { api, type PublicForm as PublicFormT } from '../lib/api';

export default function PublicForm() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<PublicFormT | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState<Record<string, string | number | string[]>>({});

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    (async () => {
      try {
        const form = await api.getPublicForm(slug);
        if (cancelled) return;
        setData(form);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Form not found.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  function setValue(qid: string, value: string | number | string[]) {
    setValues((v) => ({ ...v, [qid]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!slug) return;
    setSubmitting(true);
    setError('');
    try {
      const answers = Object.entries(values).map(([questionId, value]) => ({
        questionId,
        value,
      }));
      await api.submitResponse(slug, answers);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading form…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-6 text-center">
        <div className="text-5xl">🔍</div>
        <h1 className="font-display text-2xl font-bold text-gray-900">
          Form not found
        </h1>
        <p className="text-gray-600">{error || 'This form does not exist.'}</p>
        <a
          href="/"
          className="rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
        >
          Made with Formly
        </a>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-50 px-6 text-center">
        <div className="text-5xl">✅</div>
        <h1 className="font-display text-2xl font-bold text-gray-900">
          Thanks for your response!
        </h1>
        <p className="text-gray-600">Your answer has been recorded.</p>
        <a
          href="/"
          className="rounded-xl border border-gray-200 px-6 py-2.5 font-semibold text-gray-700 hover:border-brand-300"
        >
          Powered by Formly
        </a>
      </div>
    );
  }

  const { form, questions } = data;

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="mx-auto max-w-2xl px-6">
        {/* Header */}
        <div className="rounded-3xl border border-gray-100 bg-white p-8 shadow-sm">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-500">
            Formly
          </div>
          <h1 className="font-display text-2xl font-extrabold text-gray-900">
            {form.title}
          </h1>
          {form.description && (
            <p className="mt-2 text-gray-600">{form.description}</p>
          )}
          {!form.acceptResponses && (
            <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
              This form is no longer accepting responses.
            </div>
          )}
        </div>

        {/* Form body */}
        <form
          onSubmit={onSubmit}
          className="mt-6 space-y-5 rounded-3xl border border-gray-100 bg-white p-8 shadow-sm"
        >
          {questions.length === 0 && (
            <p className="text-sm text-gray-500">This form has no questions.</p>
          )}
          {questions.map((q, idx) => (
            <div key={q.id}>
              <label className="block text-sm font-medium text-gray-900">
                {idx + 1}. {q.label}
                {q.required && <span className="text-red-500"> *</span>}
              </label>
              {q.helpText && (
                <p className="mt-0.5 text-xs text-gray-500">{q.helpText}</p>
              )}

              <div className="mt-2">
                {q.type === 'text' && (
                  <input
                    type="text"
                    required={q.required}
                    value={(values[q.id] as string) ?? ''}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                  />
                )}

                {q.type === 'paragraph' && (
                  <textarea
                    rows={3}
                    required={q.required}
                    value={(values[q.id] as string) ?? ''}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
                  />
                )}

                {(q.type === 'choice' || q.type === 'checkbox') && (
                  <div className="space-y-2">
                    {q.options.map((opt) => {
                      if (q.type === 'choice') {
                        return (
                          <label
                            key={opt}
                            className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm hover:border-brand-300"
                          >
                            <input
                              type="radio"
                              name={q.id}
                              required={q.required}
                              checked={values[q.id] === opt}
                              onChange={() => setValue(q.id, opt)}
                              className="h-4 w-4"
                            />
                            {opt}
                          </label>
                        );
                      }
                      // checkbox
                      const selected = (values[q.id] as string[]) ?? [];
                      const checked = selected.includes(opt);
                      return (
                        <label
                          key={opt}
                          className="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm hover:border-brand-300"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selected, opt]
                                : selected.filter((s) => s !== opt);
                              setValue(q.id, next);
                            }}
                            className="h-4 w-4"
                          />
                          {opt}
                        </label>
                      );
                    })}
                  </div>
                )}

                {q.type === 'dropdown' && (
                  <select
                    required={q.required}
                    value={(values[q.id] as string) ?? ''}
                    onChange={(e) => setValue(q.id, e.target.value)}
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
                  >
                    <option value="">Select an option…</option>
                    {q.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}

                {q.type === 'rating' && (
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setValue(q.id, n)}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border text-lg font-bold transition ${
                          values[q.id] === n
                            ? 'border-brand-500 bg-brand-50 text-brand-600'
                            : 'border-gray-200 text-gray-500 hover:border-brand-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {error && (
            <div className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600">
              {error}
            </div>
          )}

          {form.acceptResponses && questions.length > 0 && (
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-brand-500 py-3 font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {submitting ? 'Submitting…' : 'Submit response'}
            </button>
          )}
        </form>

        <p className="mt-6 text-center text-sm text-gray-400">
          <a href="/" className="font-medium text-brand-500 hover:underline">
            Powered by Formly
          </a>
        </p>
      </div>
    </div>
  );
}
