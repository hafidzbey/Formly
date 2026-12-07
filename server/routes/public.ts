import { Router, type Request, type Response } from 'express';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { forms, questions, responses, answers } from '../db/schema';

const router = Router();

// GET /api/public/:slug — fetch a public form (no auth)
router.get('/:slug', async (req: Request, res: Response) => {
  const slug = req.params.slug;

  const [form] = await db
    .select({
      id: forms.id,
      title: forms.title,
      description: forms.description,
      acceptResponses: forms.acceptResponses,
    })
    .from(forms)
    .where(eq(forms.slug, slug))
    .limit(1);

  if (!form) {
    res.status(404).json({ error: 'Form not found.' });
    return;
  }

  const qs = await db
    .select({
      id: questions.id,
      type: questions.type,
      label: questions.label,
      helpText: questions.helpText,
      required: questions.required,
      options: questions.options,
    })
    .from(questions)
    .where(eq(questions.formId, form.id))
    .orderBy(asc(questions.position));

  res.json({ form, questions: qs });
});

const submissionSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        value: z.union([z.string(), z.number(), z.array(z.string())]),
      })
    )
    .max(100),
});

// POST /api/public/:slug/submit — submit a response (no auth)
router.post('/:slug/submit', async (req: Request, res: Response) => {
  const slug = req.params.slug;

  const [form] = await db
    .select({ id: forms.id, acceptResponses: forms.acceptResponses })
    .from(forms)
    .where(eq(forms.slug, slug))
    .limit(1);

  if (!form) {
    res.status(404).json({ error: 'Form not found.' });
    return;
  }
  if (!form.acceptResponses) {
    res.status(403).json({ error: 'This form is no longer accepting responses.' });
    return;
  }

  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  // Validate that all questionIds belong to this form
  const qs = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.formId, form.id));
  const validIds = new Set(qs.map((q) => q.id));

  const [response] = await db
    .insert(responses)
    .values({ formId: form.id })
    .returning();

  const rows = parsed.data.answers
    .filter((a) => validIds.has(a.questionId))
    .map((a) => ({
      responseId: response.id,
      questionId: a.questionId,
      value:
        typeof a.value === 'string'
          ? a.value
          : Array.isArray(a.value)
          ? JSON.stringify(a.value)
          : String(a.value),
    }));

  if (rows.length > 0) {
    await db.insert(answers).values(rows);
  }

  res.status(201).json({ submitted: true });
});

export default router;
