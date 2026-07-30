import Link from 'next/link'
import { signOut } from '@/lib/auth'

export function CategoryNav({
  categories,
  activeCategory,
  userEmail,
}: {
  categories: string[]
  activeCategory?: string
  userEmail?: string | null
}) {
  return (
    <nav className="flex w-48 shrink-0 flex-col gap-1 border-r border-gray-200 p-4 dark:border-gray-800">
      <Link
        href="/notes/new"
        className="mb-4 rounded-md bg-black px-3 py-2 text-center text-sm text-white hover:bg-gray-800"
      >
        + 새 메모
      </Link>
      <Link
        href="/notes"
        className={`rounded px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 ${
          !activeCategory ? 'font-semibold' : ''
        }`}
      >
        전체
      </Link>
      {categories.map((c) => (
        <Link
          key={c}
          href={`/notes/c/${encodeURIComponent(c)}`}
          className={`rounded px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 ${
            activeCategory === c ? 'font-semibold' : ''
          }`}
        >
          {c}
        </Link>
      ))}
      <div className="mt-auto flex flex-col gap-1 pt-4">
        <Link href="/search" className="rounded px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">
          검색
        </Link>
        <Link href="/settings" className="rounded px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">
          설정
        </Link>
        <form
          action={async () => {
            'use server'
            await signOut({ redirectTo: '/' })
          }}
        >
          <button
            type="submit"
            className="w-full truncate rounded px-3 py-1.5 text-left text-xs text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
          >
            {userEmail} · 로그아웃
          </button>
        </form>
      </div>
    </nav>
  )
}
