import { notFound } from 'next/navigation'
import Link from 'next/link'
import { requireUser } from '@/lib/session'
import { getNote } from '@/lib/data/notes'
import { Markdown } from '@/components/markdown'

export default async function NoteDetailPage({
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

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-500 dark:bg-gray-800">
          {note.category}
        </span>
        <div className="flex gap-3">
          <a href={`/notes/${note.id}/export`} className="text-sm text-gray-500 hover:text-gray-800">
            .md로 내보내기
          </a>
          <Link href={`/notes/${note.id}/edit`} className="text-sm text-gray-500 hover:text-gray-800">
            편집
          </Link>
        </div>
      </div>
      <h1 className="text-2xl font-bold">{note.title}</h1>
      {note.url && (
        <a
          href={note.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-md border border-gray-200 p-3 hover:border-gray-400 dark:border-gray-800"
        >
          {note.ogImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={note.ogImage} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm text-blue-500 underline">{note.url}</p>
            {note.ogDesc && <p className="mt-0.5 line-clamp-2 text-xs text-gray-400">{note.ogDesc}</p>}
          </div>
        </a>
      )}
      {note.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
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
      <Markdown>{note.body}</Markdown>
    </article>
  )
}
