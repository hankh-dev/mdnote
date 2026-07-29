import { signIn } from '@/lib/auth'

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-2xl font-semibold">로그인</h1>
      <form
        action={async () => {
          'use server'
          await signIn('google', { redirectTo: '/notes' })
        }}
      >
        <button
          type="submit"
          className="rounded-md border border-gray-300 px-5 py-2.5 hover:bg-gray-50"
        >
          Google로 계속하기
        </button>
      </form>
    </main>
  )
}
