import { requireUser } from '@/lib/session'
import { listNotes } from '@/lib/data/notes'
import { NoteCard } from '@/components/note-card'

export default async function NotesPage() {
  const user = await requireUser()
  const notes = await listNotes(user.id)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">전체 메모</h1>
      {notes.length === 0 ? (
        <p className="text-sm text-gray-400">아직 메모가 없습니다.</p>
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
