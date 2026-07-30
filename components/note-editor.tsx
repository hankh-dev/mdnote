'use client'

import { useState } from 'react'
import { Markdown } from './markdown'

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
  }
}) {
  const [body, setBody] = useState(initial?.body ?? '')

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex gap-3">
        <input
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

      <input
        name="url"
        defaultValue={initial?.url ?? ''}
        placeholder="https://... (있으면 북마크로 표시됩니다)"
        className="rounded-md border border-gray-300 px-3 py-2 dark:border-gray-700 dark:bg-transparent"
      />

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
