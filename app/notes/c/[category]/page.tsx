import { requireUser } from '@/lib/session'
import { listNotes } from '@/lib/data/notes'
import { NoteCard } from '@/components/note-card'

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>
}) {
  const { category } = await params
  const user = await requireUser()
  const notes = await listNotes(user.id, { category })

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{category}</h1>
      {notes.length === 0 ? (
        <p className="text-sm text-gray-400">이 카테고리에는 메모가 없습니다.</p>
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
