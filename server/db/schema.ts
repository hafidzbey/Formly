import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 80 }).notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    avatarColor: varchar('avatar_color', { length: 20 })
      .default('fuchsia')
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_idx').on(t.email),
  })
);

export const forms = pgTable(
  'forms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 140 }).notNull(),
    description: varchar('description', { length: 400 }).default('').notNull(),
    // Public slug used in the shareable URL /f/:slug
    slug: varchar('slug', { length: 16 }).notNull(),
    acceptResponses: boolean('accept_responses').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    slugIdx: uniqueIndex('forms_slug_idx').on(t.slug),
    ownerIdx: index('forms_owner_idx').on(t.ownerId),
  })
);

// question types: text | paragraph | choice | dropdown | rating | checkbox
export const questions = pgTable(
  'questions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    formId: uuid('form_id')
      .notNull()
      .references(() => forms.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 16 }).notNull(),
    label: varchar('label', { length: 200 }).notNull(),
    helpText: varchar('help_text', { length: 200 }).default('').notNull(),
    required: boolean('required').default(false).notNull(),
    // For choice/dropdown/checkbox: JSON array of option strings
    options: jsonb('options').$type<string[]>().default([]).notNull(),
    position: integer('position').default(0).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    formPosIdx: index('questions_form_pos_idx').on(t.formId, t.position),
  })
);

// One submission by an anonymous respondent
export const responses = pgTable(
  'responses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    formId: uuid('form_id')
      .notNull()
      .references(() => forms.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => ({
    formIdx: index('responses_form_idx').on(t.formId),
  })
);

// A single answer (value) for one question within a response
export const answers = pgTable(
  'answers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    responseId: uuid('response_id')
      .notNull()
      .references(() => responses.id, { onDelete: 'cascade' }),
    questionId: uuid('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    // text value for text/paragraph/choice/dropdown; number for rating; JSON array for checkbox
    value: text('value').default('').notNull(),
  },
  (t) => ({
    responseIdx: index('answers_response_idx').on(t.responseId),
    questionIdx: index('answers_question_idx').on(t.questionId),
  })
);

export type User = typeof users.$inferSelect;
export type Form = typeof forms.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type FormResponse = typeof responses.$inferSelect;
export type Answer = typeof answers.$inferSelect;
