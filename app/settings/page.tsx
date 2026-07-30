import Link from 'next/link'
import { requireUser } from '@/lib/session'
import { ImportForm } from '@/components/import-form'

export default async function SettingsPage() {
  await requireUser()

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">설정</h1>
        <Link href="/notes" className="text-sm text-gray-500 hover:text-gray-800">
          메모로 돌아가기
        </Link>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">내보내기</h2>
        <p className="text-sm text-gray-500">
          전체 메모를 zip으로 내려받습니다. 압축을 풀면 카테고리별 폴더 구조 그대로 Obsidian 등에서 열 수 있습니다.
        </p>
        <a
          href="/settings/export"
          className="self-start rounded-md border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
        >
          전체 메모 내려받기 (.zip)
        </a>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">가져오기</h2>
        <p className="text-sm text-gray-500">
          .md 파일 하나 또는 .zip을 올리세요. frontmatter에 <code>id</code>가 있으면 기존 메모를 갱신하고,
          없으면 새 메모로 만듭니다.
        </p>
        <ImportForm />
      </section>
    </div>
  )
}
