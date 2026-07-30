'use server'

import JSZip from 'jszip'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/session'
import { parseNote } from '@/lib/markdown'
import { createNote, createNoteWithId, getNote, noteIdExistsForAnyUser, updateNote, type NoteInput } from '@/lib/data/notes'

const MAX_ZIP_BYTES = 20 * 1024 * 1024 // 20MB — 압축 파일 자체 크기 상한
const MAX_TOTAL_DECOMPRESSED = 50 * 1024 * 1024 // 50MB — 풀었을 때 누적 상한
const MAX_ENTRIES = 500

export type ImportAction = 'insert-new' | 'insert-with-id' | 'update' | 'conflict'

export type ImportItem = {
  key: string
  parsedId?: string
  title: string
  body: string
  category: string
  url?: string
  tags: string[]
  action: ImportAction
}

export type ImportPreview = {
  items: ImportItem[]
  counts: { insert: number; update: number; conflict: number }
}

type RawEntry = { filename: string; folderCategory?: string; raw: string }

// zip 폴더 경로 첫 세그먼트를 카테고리로 쓴다. '..'나 절대경로는 zip slip 방어 차원에서 통째로 건너뛴다.
function isUnsafeZipPath(path: string): boolean {
  if (path.startsWith('/')) return true
  return path.split('/').some((seg) => seg === '..')
}

async function extractEntries(file: File): Promise<RawEntry[]> {
  const isZip = file.name.toLowerCase().endsWith('.zip') || file.type === 'application/zip'

  if (!isZip) {
    const raw = await file.text()
    const filename = file.name.replace(/\.md$/i, '')
    return [{ filename, raw }]
  }

  if (file.size > MAX_ZIP_BYTES) {
    throw new Error(`zip 파일이 너무 큽니다 (최대 ${MAX_ZIP_BYTES / 1024 / 1024}MB)`)
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  const mdEntries = Object.values(zip.files).filter(
    (f) => !f.dir && f.name.toLowerCase().endsWith('.md') && !isUnsafeZipPath(f.name)
  )

  if (mdEntries.length > MAX_ENTRIES) {
    throw new Error(`항목이 너무 많습니다 (최대 ${MAX_ENTRIES}개)`)
  }

  const entries: RawEntry[] = []
  let totalBytes = 0

  for (const entry of mdEntries) {
    const raw = await entry.async('string')
    totalBytes += raw.length
    if (totalBytes > MAX_TOTAL_DECOMPRESSED) {
      throw new Error('압축 해제한 전체 크기가 너무 큽니다')
    }

    const parts = entry.name.split('/')
    const filename = parts[parts.length - 1].replace(/\.md$/i, '')
    const folderCategory = parts.length > 1 ? parts[0] : undefined

    entries.push({ filename, folderCategory, raw })
  }

  return entries
}

// 미리보기 단계: DB에 아무것도 쓰지 않는다. 각 항목이 신규/갱신/충돌 중 무엇인지만 판정한다.
export async function previewImportAction(formData: FormData): Promise<ImportPreview> {
  const user = await requireUser()
  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) {
    throw new Error('파일을 선택하세요')
  }

  const entries = await extractEntries(file)
  const items: ImportItem[] = []
  const counts = { insert: 0, update: 0, conflict: 0 }

  for (const entry of entries) {
    const parsed = parseNote(entry.raw, entry.filename)
    // 카테고리 우선순위: zip 폴더 경로 > frontmatter > 'inbox'
    const category = entry.folderCategory ?? parsed.category ?? 'inbox'

    let action: ImportAction
    let parsedId: string | undefined

    if (parsed.id) {
      const mine = await getNote(user.id, parsed.id)
      if (mine) {
        action = parsed.updated && mine.updatedAt > parsed.updated ? 'conflict' : 'update'
        parsedId = parsed.id
      } else {
        // 남의 id를 그대로 덮어쓰지 않는다 — PLAN.md § Import 표 세 번째 줄.
        const existsElsewhere = await noteIdExistsForAnyUser(parsed.id)
        action = existsElsewhere ? 'insert-new' : 'insert-with-id'
        parsedId = existsElsewhere ? undefined : parsed.id
      }
    } else {
      action = 'insert-new'
    }

    counts[action === 'insert-new' || action === 'insert-with-id' ? 'insert' : action]++

    items.push({
      key: String(items.length),
      parsedId,
      title: parsed.title,
      body: parsed.body,
      category,
      url: parsed.url,
      tags: parsed.tags,
      action,
    })
  }

  return { items, counts }
}

// 적용 단계: 미리보기에서 이미 계산해 둔 action을 그대로 실행한다.
// conflictStrategy는 action === 'conflict'인 항목에만 적용된다.
export async function applyImportAction(
  items: ImportItem[],
  conflictStrategy: 'overwrite' | 'skip' | 'copy'
): Promise<{ created: number; updated: number; skipped: number }> {
  const user = await requireUser()
  let created = 0
  let updated = 0
  let skipped = 0

  for (const item of items) {
    const input: NoteInput = {
      title: item.title,
      body: item.body,
      category: item.category,
      url: item.url ?? null,
      tags: item.tags,
    }

    if (item.action === 'insert-new') {
      await createNote(user.id, input)
      created++
    } else if (item.action === 'insert-with-id' && item.parsedId) {
      await createNoteWithId(user.id, item.parsedId, input)
      created++
    } else if (item.action === 'update' && item.parsedId) {
      await updateNote(user.id, item.parsedId, input)
      updated++
    } else if (item.action === 'conflict' && item.parsedId) {
      if (conflictStrategy === 'skip') {
        skipped++
      } else if (conflictStrategy === 'overwrite') {
        await updateNote(user.id, item.parsedId, input)
        updated++
      } else {
        await createNote(user.id, input)
        created++
      }
    }
  }

  revalidatePath('/notes')
  return { created, updated, skipped }
}
