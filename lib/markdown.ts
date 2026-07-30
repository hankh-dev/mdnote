import matter from 'gray-matter'
import type { Note } from '@/db/schema/notes'

// export/import 공용 계약 (PLAN.md § 스키마 frontmatter 형식).
// DB 컬럼이 진실이고 frontmatter는 export 시점에 여기서 합성, import 시점에 여기서 파싱한다.
// user_id는 절대 넣지 않는다 — 소유권은 파일이 아니라 세션이 정한다.

export function serializeNote(note: Note): string {
  const frontmatter: Record<string, unknown> = {
    id: note.id,
    title: note.title,
    category: note.category,
    tags: note.tags,
    created: note.createdAt.toISOString(),
    updated: note.updatedAt.toISOString(),
  }
  if (note.url) frontmatter.url = note.url

  return matter.stringify(note.body, frontmatter)
}

export type ParsedNote = {
  id?: string
  title: string
  category?: string
  url?: string
  tags: string[]
  updated?: Date
  body: string
}

function firstHeading(content: string): string | undefined {
  const match = content.match(/^#\s+(.+)$/m)
  return match?.[1]?.trim()
}

function parseDate(v: unknown): Date | undefined {
  if (typeof v !== 'string') return undefined
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? undefined : d
}

// fallbackTitle: 보통 파일명(확장자 제외). 우선순위 — frontmatter title > 본문 첫 # 헤딩 > fallback.
export function parseNote(raw: string, fallbackTitle: string): ParsedNote {
  const { data, content } = matter(raw)
  const body = content.trim()
  const title =
    (typeof data.title === 'string' && data.title.trim()) || firstHeading(body) || fallbackTitle

  return {
    id: typeof data.id === 'string' ? data.id : undefined,
    title,
    category: typeof data.category === 'string' ? data.category.trim() : undefined,
    url: typeof data.url === 'string' ? data.url.trim() : undefined,
    tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
    updated: parseDate(data.updated),
    body,
  }
}
