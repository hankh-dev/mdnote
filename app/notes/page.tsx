import { requireUser } from '@/lib/session'
import { signOut } from '@/lib/auth'

// Phase 1 확인용 스텁. 실제 목록/카테고리/작성 UI는 Phase 2에서 구현한다 (PLAN.md 참고).
export default async function NotesPage() {
  const user = await requireUser()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <p>
        환영합니다, {user.name ?? user.email}
      </p>
      <form
        action={async () => {
          'use server'
          await signOut({ redirectTo: '/' })
        }}
      >
        <button
          type="submit"
          className="rounded-md border border-gray-300 px-4 py-2 hover:bg-gray-50"
        >
          로그아웃
        </button>
      </form>
    </main>
  )
}
