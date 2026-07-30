'use client'

import { useRef, useState } from 'react'
import { Markdown } from './markdown'
import { fetchMetadata } from '@/app/actions/metadata'

export function NoteEditor({
  action,
  initial,
}: {
  action: (formData: FormData) => void
  initial?: {
    title?: string
    body?: string
    category?: string
    url?: string | null
    tags?: string[]
    ogImage?: string | null
    ogDesc?: string | null
  }
}) {
  const [body, setBody] = useState(initial?.body ?? '')
  const [ogImage, setOgImage] = useState(initial?.ogImage ?? '')
  const [ogDesc, setOgDesc] = useState(initial?.ogDesc ?? '')
  const [loadingUrl, setLoadingUrl] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  async function handleUrlBlur(e: React.FocusEvent<HTMLInputElement>) {
    const url = e.target.value.trim()
    if (!url) return

    setLoadingUrl(true)
    try {
      const meta = await fetchMetadata(url)
      if (meta?.title && titleRef.current && !titleRef.current.value.trim()) {
        titleRef.current.value = meta.title
      }
      if (meta?.image) setOgImage(meta.image)
      if (meta?.description) setOgDesc(meta.description)
    } finally {
      setLoadingUrl(false)
    }
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex gap-3">
        <input
          ref={titleRef}
          name="title"
          defaultValue={initial?.title}
          placeholder="제목"
          required
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-lg dark:border-gray-700 dark:bg-transparent"
        />
        <input
          name="category"
          defaultValue={initial?.category ?? 'inbox'}
          placeholder="카테고리"
          className="w-40 rounded-md border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-transparent"
        />
      </div>

      <div>
        <div className="flex items-center gap-2">
          <input
            name="url"
            type="text"
            defaultValue={initial?.url ?? ''}
            onBlur={handleUrlBlur}
            placeholder="https://... (있으면 북마크로 표시됩니다)"
            className="flex-1 rounded-md border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-transparent"
          />
          {loadingUrl && <span className="shrink-0 text-xs text-gray-400">가져오는 중…</span>}
        </div>
        {ogImage && (
          <div className="mt-2 flex items-center gap-3 rounded-md border border-gray-200 p-2 dark:border-gray-800">
            {/* 외부 이미지라 next/image 대신 일반 img 사용 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ogImage} alt="" className="h-16 w-16 rounded object-cover" />
            {ogDesc && <p className="line-clamp-3 text-xs text-gray-500">{ogDesc}</p>}
          </div>
        )}
      </div>

      <input type="hidden" name="ogImage" value={ogImage} />
      <input type="hidden" name="ogDesc" value={ogDesc} />

      <input
        name="tags"
        defaultValue={initial?.tags?.join(', ')}
        placeholder="태그 (쉼표로 구분)"
        className="rounded-md border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-transparent"
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <textarea
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="마크다운으로 작성하세요"
          rows={16}
          className="rounded-md border border-gray-300 p-3 font-mono text-sm dark:border-gray-700 dark:bg-transparent"
        />
        <div className="overflow-auto rounded-md border border-gray-200 p-3 dark:border-gray-800">
          {body ? <Markdown>{body}</Markdown> : <p className="text-sm text-gray-400">미리보기</p>}
        </div>
      </div>

      <button
        type="submit"
        className="self-start rounded-md bg-black px-5 py-2 text-white hover:bg-gray-800"
      >
        저장
      </button>
    </form>
  )
}
