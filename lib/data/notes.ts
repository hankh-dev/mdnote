import 'server-only'
import { and, arrayContains, desc, eq, ilike, or } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from '@/db'
import { notes, type Note } from '@/db/schema/notes'

// db를 import하는 유일한 파일 (PLAN.md 참고). 나머지 코드는 여기 함수만 쓴다.
// 단건 조회/수정/삭제는 반드시 userId를 같이 걸어서, id로 먼저 찾은 뒤 소유권을 비교하지 않는다.

export type NoteInput = {
  title: string
  body?: string
  category?: string
  url?: string | null
  ogImage?: string | null
  ogDesc?: string | null
  tags?: string[]
}

export type NotePatch = Partial<NoteInput>

export async function listNotes(userId: string, opts?: { category?: string }): Promise<Note[]> {
  const where = opts?.category
    ? and(eq(notes.userId, userId), eq(notes.category, opts.category))
    : eq(notes.userId, userId)

  return db.select().from(notes).where(where).orderBy(desc(notes.updatedAt))
}

export async function getNote(userId: string, id: string): Promise<Note | null> {
  const rows = await db
    .select()
    .from(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .limit(1)

  return rows[0] ?? null
}

export async function createNote(userId: string, input: NoteInput): Promise<Note> {
  const [row] = await db
    .insert(notes)
    .values({
      id: `n_${nanoid()}`,
      userId,
      title: input.title,
      body: input.body ?? '',
      category: input.category ?? 'inbox',
      url: input.url ?? null,
      ogImage: input.ogImage ?? null,
      ogDesc: input.ogDesc ?? null,
      tags: input.tags ?? [],
    })
    .returning()

  return row
}

// PLAN.md의 import 규칙(§ 지켜야 할 규칙 하나 / Import)이 요구하는 형태:
// 정해진 id로 새 메모를 만들어야 할 때(다른 기기 복원, 남의 id 충돌 회피 후 재발급 등) 쓴다.
export async function createNoteWithId(userId: string, id: string, input: NoteInput): Promise<Note> {
  const [row] = await db
    .insert(notes)
    .values({
      id,
      userId,
      title: input.title,
      body: input.body ?? '',
      category: input.category ?? 'inbox',
      url: input.url ?? null,
      ogImage: input.ogImage ?? null,
      ogDesc: input.ogDesc ?? null,
      tags: input.tags ?? [],
    })
    .returning()

  return row
}

export async function updateNote(userId: string, id: string, patch: NotePatch): Promise<Note | null> {
  const [row] = await db
    .update(notes)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning()

  return row ?? null
}

export async function deleteNote(userId: string, id: string): Promise<boolean> {
  const [row] = await db
    .delete(notes)
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning({ id: notes.id })

  return !!row
}

// import의 소유권 분기(PLAN.md § Import 표)에 필요한 유일한 예외: 일부러 userId로 스코프하지 않는다.
// "이 id가 남의 것으로 이미 존재하는가"를 판별하는 데만 쓴다 — 절대 데이터를 반환하지 않는다.
export async function noteIdExistsForAnyUser(id: string): Promise<boolean> {
  const rows = await db.select({ id: notes.id }).from(notes).where(eq(notes.id, id)).limit(1)
  return rows.length > 0
}

export async function listNotesByTag(userId: string, tag: string): Promise<Note[]> {
  return db
    .select()
    .from(notes)
    .where(and(eq(notes.userId, userId), arrayContains(notes.tags, [tag])))
    .orderBy(desc(notes.updatedAt))
}

export async function listCategories(userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ category: notes.category })
    .from(notes)
    .where(eq(notes.userId, userId))
    .orderBy(notes.category)

  return rows.map((r) => r.category)
}

export async function searchNotes(userId: string, q: string): Promise<Note[]> {
  const pattern = `%${q}%`
  return db
    .select()
    .from(notes)
    .where(
      and(
        eq(notes.userId, userId),
        or(ilike(notes.title, pattern), ilike(notes.body, pattern), ilike(notes.url, pattern))
      )
    )
    .orderBy(desc(notes.updatedAt))
}
