import { requireUser } from '@/lib/session'
import { listNotesByTag } from '@/lib/data/notes'
import { NoteCard } from '@/components/note-card'

export default async function TagPage({
  params,
}: {
  params: Promise<{ tag: string }>
}) {
  const { tag } = await params
  const user = await requireUser()
  const notes = await listNotesByTag(user.id, tag)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">#{tag}</h1>
      {notes.length === 0 ? (
        <p className="text-sm text-gray-400">이 태그가 붙은 메모가 없습니다.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((note) => (
            <NoteCard key={note.id} note={note} />
          ))}
        </div>
      )}
    </div>
  )
}
