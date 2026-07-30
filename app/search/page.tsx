import { requireUser } from '@/lib/session'
import { searchNotes, listCategories } from '@/lib/data/notes'
import { NoteCard } from '@/components/note-card'
import { CategoryNav } from '@/components/category-nav'

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q } = await searchParams
  const user = await requireUser()
  const [notes, categories] = await Promise.all([
    q?.trim() ? searchNotes(user.id, q.trim()) : Promise.resolve([]),
    listCategories(user.id),
  ])

  return (
    <div className="flex min-h-screen">
      <CategoryNav categories={categories} userEmail={user.email} />
      <main className="flex-1 p-6">
        <div className="flex flex-col gap-4">
          <form className="flex gap-2">
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder="제목, 본문, URL 검색"
              autoFocus
              className="flex-1 rounded-md border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-transparent"
            />
            <button type="submit" className="rounded-md bg-black px-4 py-2 text-white hover:bg-gray-800">
              검색
            </button>
          </form>

          {q?.trim() && (
            <p className="text-sm text-gray-400">
              &quot;{q}&quot; 검색 결과 {notes.length}개
            </p>
          )}

          {notes.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {notes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
