import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { customAlphabet } from 'nanoid';
import { db, pool } from './db';
import { users, forms, questions } from './db/schema';
import { hashPassword } from './auth';

const nanoid = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 10);

async function seed() {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'demo@formly.app'))
    .limit(1);

  if (existing.length > 0) {
    console.log('[seed] demo user already exists — skipping.');
    return;
  }

  const passwordHash = await hashPassword('demo12345');
  const [demo] = await db
    .insert(users)
    .values({ name: 'Demo User', email: 'demo@formly.app', passwordHash, avatarColor: 'fuchsia' })
    .returning();

  const [form] = await db
    .insert(forms)
    .values({
      ownerId: demo.id,
      title: 'Product Feedback',
      description: 'Tell us what you think about our product.',
      slug: nanoid(),
    })
    .returning();

  await db.insert(questions).values([
    {
      formId: form.id,
      type: 'text',
      label: 'What is your name?',
      required: true,
      position: 0,
    },
    {
      formId: form.id,
      type: 'choice',
      label: 'How did you hear about us?',
      options: ['Search engine', 'Social media', 'Friend', 'Advertisement'],
      position: 1,
    },
    {
      formId: form.id,
      type: 'rating',
      label: 'How satisfied are you? (1-5)',
      required: true,
      position: 2,
    },
    {
      formId: form.id,
      type: 'paragraph',
      label: 'Any additional comments?',
      position: 3,
    },
  ]);

  console.log('[seed] created demo user (demo@formly.app / demo12345) with "Product Feedback" form.');
}

seed()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[seed] failed:', err.message);
    await pool.end();
    process.exit(1);
  });
