import { pgTable, text, timestamp, index } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { users } from './auth'

export const notes = pgTable(
  'notes',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull().default(''),
    category: text('category').notNull().default('inbox'),
    url: text('url'),
    ogImage: text('og_image'),
    ogDesc: text('og_desc'),
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userCategoryIdx: index('notes_user_category_idx').on(t.userId, t.category),
    userUpdatedIdx: index('notes_user_updated_idx').on(t.userId, t.updatedAt),
  })
)

export type Note = typeof notes.$inferSelect
export type NewNote = typeof notes.$inferInsert
