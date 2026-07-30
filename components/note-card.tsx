import Link from 'next/link'
import type { Note } from '@/db/schema/notes'

function hostname(url: string) {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

export function NoteCard({ note }: { note: Note }) {
  return (
    <div className="rounded-lg border border-gray-200 p-4 hover:border-gray-400 dark:border-gray-800 dark:hover:border-gray-600">
      <Link href={`/notes/${note.id}`} className="block">
        <div className="flex gap-3">
          {note.ogImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={note.ogImage} alt="" className="h-16 w-16 shrink-0 rounded object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="truncate font-medium">{note.title}</h3>
              <span className="shrink-0 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-500 dark:bg-gray-800">
                {note.category}
              </span>
            </div>
            {note.url && <p className="mt-1 truncate text-xs text-gray-400">🔖 {hostname(note.url)}</p>}
            {note.body && <p className="mt-2 line-clamp-2 text-sm text-gray-500">{note.body}</p>}
          </div>
        </div>
      </Link>
      {note.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {note.tags.map((t) => (
            <Link
              key={t}
              href={`/notes/t/${encodeURIComponent(t)}`}
              className="rounded bg-gray-50 px-1.5 py-0.5 text-xs text-gray-400 hover:text-gray-600 dark:bg-gray-900"
            >
              #{t}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
