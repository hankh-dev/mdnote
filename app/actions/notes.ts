'use server'

import { redirect, notFound } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/session'
import { createNote, updateNote, deleteNote, type NoteInput } from '@/lib/data/notes'

function str(formData: FormData, key: string): string | undefined {
  const v = formData.get(key)
  if (typeof v !== 'string') return undefined
  const trimmed = v.trim()
  return trimmed === '' ? undefined : trimmed
}

function parseTags(formData: FormData): string[] {
  const raw = formData.get('tags')
  if (typeof raw !== 'string' || raw.trim() === '') return []
  return raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}

function readNoteInput(formData: FormData): NoteInput {
  return {
    title: str(formData, 'title') ?? '(제목 없음)',
    body: formData.get('body')?.toString() ?? '',
    category: str(formData, 'category') ?? 'inbox',
    url: str(formData, 'url') ?? null,
    ogImage: str(formData, 'ogImage') ?? null,
    ogDesc: str(formData, 'ogDesc') ?? null,
    tags: parseTags(formData),
  }
}

export async function createNoteAction(formData: FormData) {
  const user = await requireUser()
  const input = readNoteInput(formData)
  const note = await createNote(user.id, input)

  revalidatePath('/notes')
  redirect(`/notes/${note.id}`)
}

export async function updateNoteAction(id: string, formData: FormData) {
  const user = await requireUser()
  const input = readNoteInput(formData)
  const note = await updateNote(user.id, id, input)

  if (!note) {
    notFound()
  }

  revalidatePath('/notes')
  revalidatePath(`/notes/${id}`)
  redirect(`/notes/${id}`)
}

export async function deleteNoteAction(id: string) {
  const user = await requireUser()
  const deleted = await deleteNote(user.id, id)

  if (!deleted) {
    notFound()
  }

  revalidatePath('/notes')
  redirect('/notes')
}
