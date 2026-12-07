import { Router, type Request, type Response } from 'express';
import { and, eq, asc, desc, inArray } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';
import { z } from 'zod';
import { db } from '../db';
import { forms, questions, responses } from '../db/schema';
import { requireAuth, getSession } from '../auth';

const router = Router();
const nanoid = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 10);

const TYPES = ['text', 'paragraph', 'choice', 'dropdown', 'rating', 'checkbox'] as const;

const createFormSchema = z.object({
  title: z.string().min(1).max(140),
  description: z.string().max(400).optional(),
});

const questionSchema = z.object({
  type: z.enum(TYPES),
  label: z.string().min(1).max(200),
  helpText: z.string().max(200).optional(),
  required: z.boolean().optional(),
  options: z.array(z.string().max(120)).max(20).optional(),
});

async function assertOwner(formId: string, userId: string) {
  const rows = await db
    .select({ ownerId: forms.ownerId })
    .from(forms)
    .where(eq(forms.id, formId))
    .limit(1);
  return rows.length > 0 && rows[0].ownerId === userId;
}

// POST /api/forms — create a form
router.post('/', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const parsed = createFormSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const [form] = await db
    .insert(forms)
    .values({
      ownerId: session.userId,
      title: parsed.data.title,
      description: parsed.data.description ?? '',
      slug: nanoid(),
    })
    .returning();

  res.status(201).json({ form });
});

// GET /api/forms — list user's forms with response counts
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;

  const rows = await db
    .select()
    .from(forms)
    .where(eq(forms.ownerId, session.userId))
    .orderBy(desc(forms.createdAt));

  const ids = rows.map((f) => f.id);
  const counts = new Map<string, number>();
  if (ids.length > 0) {
    const respRows = await db
      .select({ formId: responses.formId })
      .from(responses)
      .where(inArray(responses.formId, ids));
    for (const r of respRows) {
      counts.set(r.formId, (counts.get(r.formId) ?? 0) + 1);
    }
  }

  const result = rows.map((f) => ({
    ...f,
    responseCount: counts.get(f.id) ?? 0,
  }));

  res.json({ forms: result });
});

// GET /api/forms/overview — cross-form analytics summary (define before :id)
router.get('/overview', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const userId = session.userId;

  const formRows = await db
    .select({ id: forms.id, title: forms.title, acceptResponses: forms.acceptResponses })
    .from(forms)
    .where(eq(forms.ownerId, userId));

  const formIds = formRows.map((f) => f.id);
  if (formIds.length === 0) {
    res.json({
      totals: { forms: 0, responses: 0, openForms: 0, responses7d: 0 },
      responsesByDay: [],
      topForms: [],
    });
    return;
  }

  const respRows = await db
    .select({ formId: responses.formId, createdAt: responses.createdAt })
    .from(responses)
    .where(inArray(responses.formId, formIds));

  const now = new Date();
  const responses7d = respRows.filter(
    (r) => now.getTime() - r.createdAt.getTime() <= 7 * 86400000
  ).length;

  const totals = {
    forms: formIds.length,
    responses: respRows.length,
    openForms: formRows.filter((f) => f.acceptResponses).length,
    responses7d,
  };

  // Responses per day, last 14 days (continuous)
  const responsesByDay: { date: string; count: number }[] = [];
  const dayMap = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const count = respRows.filter(
      (r) => r.createdAt.toISOString().slice(0, 10) === iso
    ).length;
    dayMap.set(iso, count);
    responsesByDay.push({ date: iso, count });
  }

  // Top forms by responses
  const formById = new Map(formRows.map((f) => [f.id, f]));
  const countByForm = new Map<string, number>();
  for (const r of respRows) {
    countByForm.set(r.formId, (countByForm.get(r.formId) ?? 0) + 1);
  }
  const topForms = formIds
    .map((id) => ({
      title: formById.get(id)?.title ?? 'Untitled',
      responses: countByForm.get(id) ?? 0,
    }))
    .sort((a, b) => b.responses - a.responses)
    .slice(0, 8);

  res.json({ totals, responsesByDay, topForms });
});

// GET /api/forms/:id — form detail with questions (owner only)
router.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const formId = req.params.id;

  if (!(await assertOwner(formId, session.userId))) {
    res.status(403).json({ error: 'You do not own this form.' });
    return;
  }

  const [form] = await db.select().from(forms).where(eq(forms.id, formId)).limit(1);
  if (!form) {
    res.status(404).json({ error: 'Form not found.' });
    return;
  }

  const qs = await db
    .select()
    .from(questions)
    .where(eq(questions.formId, formId))
    .orderBy(asc(questions.position));

  res.json({ form, questions: qs });
});

// POST /api/forms/:id/questions — add a question
router.post('/:id/questions', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const formId = req.params.id;

  if (!(await assertOwner(formId, session.userId))) {
    res.status(403).json({ error: 'You do not own this form.' });
    return;
  }

  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const existing = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.formId, formId));

  const [question] = await db
    .insert(questions)
    .values({
      formId,
      type: parsed.data.type,
      label: parsed.data.label,
      helpText: parsed.data.helpText ?? '',
      required: parsed.data.required ?? false,
      options: parsed.data.options ?? [],
      position: existing.length,
    })
    .returning();

  res.status(201).json({ question });
});

// DELETE /api/forms/:id/questions/:questionId — delete a question
router.delete(
  '/:id/questions/:questionId',
  requireAuth,
  async (req: Request, res: Response) => {
    const session = getSession(req)!;
    const formId = req.params.id;
    const questionId = req.params.questionId;

    if (!(await assertOwner(formId, session.userId))) {
      res.status(403).json({ error: 'You do not own this form.' });
      return;
    }

    const [deleted] = await db
      .delete(questions)
      .where(and(eq(questions.id, questionId), eq(questions.formId, formId)))
      .returning({ id: questions.id });

    if (!deleted) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    res.json({ deleted: deleted.id });
  }
);

// PATCH /api/forms/:id — toggle accept_responses / edit title
router.patch('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const formId = req.params.id;

  if (!(await assertOwner(formId, session.userId))) {
    res.status(403).json({ error: 'You do not own this form.' });
    return;
  }

  const schema = z.object({
    title: z.string().min(1).max(140).optional(),
    description: z.string().max(400).optional(),
    acceptResponses: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const [form] = await db
    .update(forms)
    .set(parsed.data)
    .where(eq(forms.id, formId))
    .returning();

  res.json({ form });
});

// DELETE /api/forms/:id — delete form (owner only)
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const formId = req.params.id;

  if (!(await assertOwner(formId, session.userId))) {
    res.status(403).json({ error: 'You do not own this form.' });
    return;
  }

  await db.delete(forms).where(eq(forms.id, formId));
  res.json({ deleted: formId });
});

// GET /api/forms/:id/responses — raw responses for the owner
router.get('/:id/responses', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const formId = req.params.id;

  if (!(await assertOwner(formId, session.userId))) {
    res.status(403).json({ error: 'You do not own this form.' });
    return;
  }

  const { answers } = await import('../db/schema');
  const respRows = await db
    .select({ id: responses.id, createdAt: responses.createdAt })
    .from(responses)
    .where(eq(responses.formId, formId))
    .orderBy(desc(responses.createdAt));

  const responseIds = respRows.map((r) => r.id);
  const answerRows =
    responseIds.length > 0
      ? await db
          .select()
          .from(answers)
          .where(inArray(answers.responseId, responseIds))
      : [];

  const byResponse = new Map<string, Record<string, string>>();
  const qRows = await db
    .select({ id: questions.id, label: questions.label })
    .from(questions)
    .where(eq(questions.formId, formId));
  const labelMap = new Map(qRows.map((q) => [q.id, q.label]));

  for (const a of answerRows) {
    const entry = byResponse.get(a.responseId) ?? {};
    entry[labelMap.get(a.questionId) ?? a.questionId] = a.value;
    byResponse.set(a.responseId, entry);
  }

  const result = respRows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt,
    answers: byResponse.get(r.id) ?? {},
  }));

  res.json({ responses: result });
});

// GET /api/forms/:id/analytics — realtime aggregated results
router.get('/:id/analytics', requireAuth, async (req: Request, res: Response) => {
  const session = getSession(req)!;
  const formId = req.params.id;

  if (!(await assertOwner(formId, session.userId))) {
    res.status(403).json({ error: 'You do not own this form.' });
    return;
  }

  const { answers } = await import('../db/schema');
  const qs = await db
    .select()
    .from(questions)
    .where(eq(questions.formId, formId))
    .orderBy(asc(questions.position));

  const totalResponses = (
    await db
      .select({ id: responses.id })
      .from(responses)
      .where(eq(responses.formId, formId))
  ).length;

  const perQuestion = qs.map((q) => {
    const isChoice =
      q.type === 'choice' || q.type === 'dropdown' || q.type === 'checkbox';
    if (isChoice) {
      // Count occurrences of each option
      const counts = new Map<string, number>();
      for (const opt of q.options) counts.set(opt, 0);
      void q;
      return { question: q, counts, totalResponses };
    }
    return { question: q, counts: new Map<string, number>(), totalResponses };
  });

  // Gather all answers for this form's questions
  const qIds = qs.map((q) => q.id);
  const answerRows =
    qIds.length > 0
      ? await db
          .select({ questionId: answers.questionId, value: answers.value })
          .from(answers)
          .where(inArray(answers.questionId, qIds))
      : [];

  for (const a of answerRows) {
    const entry = perQuestion.find((p) => p.question.id === a.questionId);
    if (!entry) continue;
    const q = entry.question;
    if (q.type === 'checkbox') {
      // value is JSON array of selected options
      try {
        const selected = JSON.parse(a.value) as string[];
        for (const s of selected) {
          entry.counts.set(s, (entry.counts.get(s) ?? 0) + 1);
        }
      } catch {
        // ignore malformed
      }
    } else if (q.type === 'choice' || q.type === 'dropdown') {
      entry.counts.set(a.value, (entry.counts.get(a.value) ?? 0) + 1);
    }
    // text/paragraph/rating handled client-side or as average
  }

  // Rating averages
  const ratingAverages = new Map<string, number>();
  for (const q of qs.filter((x) => x.type === 'rating')) {
    const vals = answerRows
      .filter((a) => a.questionId === q.id && a.value !== '')
      .map((a) => Number(a.value))
      .filter((n) => !Number.isNaN(n));
    const avg =
      vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
    ratingAverages.set(q.id, avg);
  }

  res.json({ totalResponses, perQuestion: perQuestion.map((p) => ({
    question: p.question,
    counts: Array.from(p.counts.entries()).map(([option, count]) => ({ option, count })),
  })), ratingAverages: Array.from(ratingAverages.entries()).map(([questionId, avg]) => ({ questionId, avg })) });
});

export default router;
