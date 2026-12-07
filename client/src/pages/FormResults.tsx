import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  api,
  PIE_COLORS,
  type FormSummary,
  type Question,
  type Analytics,
} from '../lib/api';

export default function FormResults() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormSummary | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    if (!id) return;
    try {
      const [data, stats] = await Promise.all([
        api.getForm(id),
        api.analytics(id),
      ]);
      setForm(data.form);
      setQuestions(data.questions);
      setAnalytics(stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load results.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadAll();
  }, [id, loadAll]);

  async function refresh() {
    if (!id) return;
    setRefreshing(true);
    try {
      const stats = await api.analytics(id);
      setAnalytics(stats);
    } catch {
      setError('Failed to refresh.');
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading results…
      </div>
    );
  }

  if (!form || !analytics) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <h1 className="font-display text-2xl font-bold text-gray-900">
          Results not available
        </h1>
        <Link to="/dashboard" className="text-brand-600 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const totalResponses = analytics.totalResponses;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(`/form/${id}`)}
              className="rounded-xl px-2 py-1 text-gray-400 hover:text-gray-700"
              aria-label="Back"
            >
              ←
            </button>
            <div>
              <h1 className="font-display text-xl font-bold text-gray-900">
                {form.title} — Results
              </h1>
              <p className="text-sm text-gray-500">
                {totalResponses} response{totalResponses !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:border-brand-300 disabled:opacity-60"
          >
            {refreshing ? 'Refreshing…' : '↻ Refresh'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {error && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {totalResponses === 0 && (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-12 text-center">
            <div className="text-4xl">📭</div>
            <h2 className="font-display mt-3 text-lg font-bold text-gray-900">
              No responses yet
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Share your form link to start collecting responses.
            </p>
          </div>
        )}

        {questions.map((q, qIdx) => {
          const entry = analytics.perQuestion.find(
            (p) => p.question.id === q.id
          );
          const isChoice =
            q.type === 'choice' || q.type === 'dropdown' || q.type === 'checkbox';
          const ratingEntry = analytics.ratingAverages.find(
            (r) => r.questionId === q.id
          );

          return (
            <section
              key={q.id}
              className="mb-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-gray-900">
                  {qIdx + 1}. {q.label}
                </h3>
                <span className="type-badge shrink-0">{q.type}</span>
              </div>

              {isChoice && entry && entry.counts.length > 0 ? (
                <div className="mt-4 grid gap-6 lg:grid-cols-2">
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={entry.counts}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="option" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#d946ef" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={entry.counts}
                        dataKey="count"
                        nameKey="option"
                        innerRadius={45}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {entry.counts.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : isChoice ? (
                <p className="mt-3 text-sm text-gray-400">
                  No answers yet for this question.
                </p>
              ) : null}

              {q.type === 'rating' && ratingEntry && (
                <div className="mt-4">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-3xl font-extrabold text-brand-600">
                      {ratingEntry.avg.toFixed(2)}
                    </span>
                    <span className="text-gray-500">/ 5 average</span>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`text-2xl ${
                          n <= Math.round(ratingEntry.avg)
                            ? 'text-amber-400'
                            : 'text-gray-200'
                        }`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(q.type === 'text' || q.type === 'paragraph') && (
                <p className="mt-3 text-sm text-gray-500">
                  {q.type === 'paragraph'
                    ? 'Open-ended answers — view the raw responses in the responses export.'
                    : 'Short answers collected. View raw responses for details.'}
                </p>
              )}
            </section>
          );
        })}
      </main>
    </div>
  );
}
