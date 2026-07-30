import { NoteEditor } from '@/components/note-editor'
import { createNoteAction } from '@/app/actions/notes'

export default function NewNotePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-xl font-semibold">새 메모</h1>
      <NoteEditor action={createNoteAction} />
    </div>
  )
}
