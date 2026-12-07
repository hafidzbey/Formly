import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import {
  api,
  getToken,
  setToken,
  type User,
  type FormSummary,
  type Overview,
} from '../lib/api';

const BRAND = '#d946ef';

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [forms, setForms] = useState<FormSummary[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [me, formData, ov] = await Promise.all([
        api.me(),
        api.listForms(),
        api.overview(),
      ]);
      setUser(me.user);
      setForms(formData.forms);
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getToken()) {
      navigate('/login');
      return;
    }
    loadAll();
  }, [loadAll, navigate]);

  async function createForm(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const { form } = await api.createForm({
        title: title.trim(),
        description: description.trim(),
      });
      setForms((prev) => [form, ...prev]);
      setTitle('');
      setDescription('');
      setShowCreate(false);
      navigate(`/form/${form.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create form.');
    }
  }

  function copyLink(form: FormSummary) {
    const url = `${window.location.origin}/f/${form.slug}`;
    navigator.clipboard.writeText(url);
    setCopiedId(form.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function deleteForm(id: string) {
    try {
      await api.deleteForm(id);
      setForms((prev) => prev.filter((f) => f.id !== id));
    } catch {
      setError('Failed to delete form.');
    }
  }

  function logout() {
    setToken(null);
    navigate('/');
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-gray-500">
        Loading your forms…
      </div>
    );
  }

  const totalResponses = forms.reduce((s, f) => s + f.responseCount, 0);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="font-display text-xl font-extrabold text-brand-600">
            Formly
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2">
              <div className={`avatar-${user?.avatarColor} flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold`}>
                {user?.name?.[0]?.toUpperCase()}
              </div>
              <span className="font-medium text-gray-700">{user?.name}</span>
            </div>
            <button
              onClick={logout}
              className="rounded-xl px-3 py-2 font-medium text-gray-500 hover:text-red-600"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        {error && (
          <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-gray-900">
              Your forms
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {forms.length} form{forms.length !== 1 ? 's' : ''} ·{' '}
              {totalResponses} response{totalResponses !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={() => setShowCreate((v) => !v)}
            className="self-start rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
          >
            {showCreate ? 'Cancel' : '+ New form'}
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={createForm}
            className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
          >
            <h3 className="font-display text-lg font-bold text-gray-900">
              Create a new form
            </h3>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Form title (e.g. Customer Feedback)"
              className="mt-4 w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              className="mt-3 w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:border-brand-400"
            />
            <button
              type="submit"
              className="mt-4 rounded-xl bg-brand-500 px-6 py-2.5 font-semibold text-white hover:bg-brand-600"
            >
              Create form
            </button>
          </form>
        )}

        {/* Cross-form overview */}
        {overview && overview.totals.responses > 0 && (
          <section className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-gray-900">
                  Response overview
                </h3>
                <p className="text-sm text-gray-600">
                  Across {overview.totals.forms} form
                  {overview.totals.forms !== 1 ? 's' : ''} ·{' '}
                  {overview.totals.openForms} open ·{' '}
                  {overview.totals.responses7d} responses in the last 7 days
                </p>
              </div>
              <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
                Last 14 days
              </span>
            </div>

            {/* KPI mini cards */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-gray-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-brand-600">
                  {overview.totals.responses}
                </div>
                <div className="text-xs text-gray-500">Total responses</div>
              </div>
              <div className="rounded-2xl bg-gray-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-gray-900">
                  {overview.totals.forms}
                </div>
                <div className="text-xs text-gray-500">Forms</div>
              </div>
              <div className="rounded-2xl bg-gray-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-emerald-600">
                  {overview.totals.openForms}
                </div>
                <div className="text-xs text-gray-500">Open forms</div>
              </div>
              <div className="rounded-2xl bg-gray-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-gray-900">
                  {overview.totals.responses7d}
                </div>
                <div className="text-xs text-gray-500">Last 7 days</div>
              </div>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-3">
              {/* Responses over time */}
              <div className="lg:col-span-2">
                <h4 className="text-sm font-semibold text-gray-700">
                  Responses over time
                </h4>
                <div className="mt-2 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={overview.responsesByDay}>
                      <defs>
                        <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
                          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10 }}
                        tickFormatter={(v: string) => v.slice(5)}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke={BRAND}
                        strokeWidth={2}
                        fill="url(#fg)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Top forms */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700">
                  Top forms by responses
                </h4>
                <div className="mt-2 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overview.topForms}
                      layout="vertical"
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="title"
                        width={110}
                        tick={{ fontSize: 10 }}
                      />
                      <Tooltip />
                      <Bar dataKey="responses" fill={BRAND} radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </section>
        )}

        {forms.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-gray-200 bg-white p-12 text-center">
            <div className="text-4xl">📝</div>
            <h3 className="font-display mt-3 text-lg font-bold text-gray-900">
              No forms yet
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              Create your first form and share the link to start collecting
              responses.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {forms.map((f) => (
              <div
                key={f.id}
                className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/form/${f.id}`}
                      className="font-display text-lg font-bold text-gray-900 hover:text-brand-600"
                    >
                      {f.title}
                    </Link>
                    {f.description && (
                      <p className="mt-1 truncate text-sm text-gray-500">
                        {f.description}
                      </p>
                    )}
                  </div>
                  <span
                    className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      f.acceptResponses
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {f.acceptResponses ? 'Open' : 'Closed'}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                  <span className="text-sm text-gray-500">
                    {f.responseCount} response{f.responseCount !== 1 ? 's' : ''}
                  </span>
                  <div className="flex items-center gap-2 text-sm">
                    <Link
                      to={`/form/${f.id}`}
                      className="rounded-xl border border-gray-200 px-3 py-1.5 font-medium text-gray-700 hover:border-brand-300"
                    >
                      Edit
                    </Link>
                    <Link
                      to={`/form/${f.id}/results`}
                      className="rounded-xl border border-gray-200 px-3 py-1.5 font-medium text-gray-700 hover:border-brand-300"
                    >
                      Results
                    </Link>
                    <button
                      onClick={() => copyLink(f)}
                      className="rounded-xl bg-brand-500 px-3 py-1.5 font-semibold text-white hover:bg-brand-600"
                    >
                      {copiedId === f.id ? 'Copied!' : 'Copy link'}
                    </button>
                    <button
                      onClick={() => deleteForm(f.id)}
                      className="rounded-xl px-2 py-1.5 text-red-500 hover:bg-red-50"
                      aria-label="Delete form"
                    >
                      🗑
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
