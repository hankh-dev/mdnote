import { redirect } from 'next/navigation'
import Link from 'next/link'
import { auth } from '@/lib/auth'

export default async function LandingPage() {
  const session = await auth()
  if (session?.user) {
    redirect('/notes')
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-3xl font-bold">마크다운 메모 + 북마크</h1>
      <p className="max-w-md text-gray-500">
        카테고리별로 메모를 정리하고, URL을 붙여넣으면 자동으로 제목과 썸네일을 가져옵니다.
        본문은 언제든 .md 파일로 내보내고 다시 가져올 수 있습니다.
      </p>
      <Link
        href="/login"
        className="rounded-md bg-black px-5 py-2.5 text-white hover:bg-gray-800"
      >
        시작하기
      </Link>
    </main>
  )
}
