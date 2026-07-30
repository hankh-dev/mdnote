'use client'

import { useState } from 'react'
import { previewImportAction, applyImportAction, type ImportPreview } from '@/app/actions/transfer'

export function ImportForm() {
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ created: number; updated: number; skipped: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handlePreview(formData: FormData) {
    setError(null)
    setResult(null)
    setBusy(true)
    try {
      const p = await previewImportAction(formData)
      setPreview(p)
    } catch (e) {
      setError(e instanceof Error ? e.message : '가져오기 실패')
    } finally {
      setBusy(false)
    }
  }

  async function handleApply(strategy: 'overwrite' | 'skip' | 'copy') {
    if (!preview) return
    setBusy(true)
    setError(null)
    try {
      const r = await applyImportAction(preview.items, strategy)
      setResult(r)
      setPreview(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '적용 실패')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <form action={handlePreview} className="flex items-center gap-2">
        <input type="file" name="file" accept=".md,.zip" required className="text-sm" />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50"
        >
          미리보기
        </button>
      </form>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {preview && (
        <div className="rounded-md border border-gray-200 p-3 text-sm dark:border-gray-800">
          <p>
            가져올 항목 {preview.items.length}개 — 신규 {preview.counts.insert}, 갱신 {preview.counts.update}
            {preview.counts.conflict > 0 && (
              <span className="text-amber-600"> · ⚠ {preview.counts.conflict}개는 서버 쪽이 더 최근에 수정됨</span>
            )}
          </p>
          <div className="mt-3 flex gap-2">
            {preview.counts.conflict > 0 ? (
              <>
                <button
                  onClick={() => handleApply('overwrite')}
                  disabled={busy}
                  className="rounded-md bg-black px-3 py-1.5 text-white disabled:opacity-50"
                >
                  덮어쓰기
                </button>
                <button
                  onClick={() => handleApply('skip')}
                  disabled={busy}
                  className="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-50"
                >
                  건너뛰기
                </button>
                <button
                  onClick={() => handleApply('copy')}
                  disabled={busy}
                  className="rounded-md border border-gray-300 px-3 py-1.5 disabled:opacity-50"
                >
                  사본으로
                </button>
              </>
            ) : (
              <button
                onClick={() => handleApply('skip')}
                disabled={busy}
                className="rounded-md bg-black px-3 py-1.5 text-white disabled:opacity-50"
              >
                가져오기
              </button>
            )}
          </div>
        </div>
      )}

      {result && (
        <p className="text-sm text-green-600">
          완료 — 신규 {result.created}, 갱신 {result.updated}
          {result.skipped > 0 && `, 건너뜀 ${result.skipped}`}
        </p>
      )}
    </div>
  )
}
