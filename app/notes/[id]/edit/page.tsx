import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/session'
import { getNote } from '@/lib/data/notes'
import { NoteEditor } from '@/components/note-editor'
import { updateNoteAction, deleteNoteAction } from '@/app/actions/notes'

export default async function EditNotePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const user = await requireUser()
  const note = await getNote(user.id, id)

  if (!note) {
    notFound()
  }

  const boundUpdate = updateNoteAction.bind(null, note.id)
  const boundDelete = deleteNoteAction.bind(null, note.id)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">메모 편집</h1>
        <form action={boundDelete}>
          <button type="submit" className="text-sm text-red-500 hover:text-red-700">
            삭제
          </button>
        </form>
      </div>
      <NoteEditor
        action={boundUpdate}
        initial={{
          title: note.title,
          body: note.body,
          category: note.category,
          url: note.url,
          tags: note.tags,
          ogImage: note.ogImage,
          ogDesc: note.ogDesc,
        }}
      />
    </div>
  )
}
