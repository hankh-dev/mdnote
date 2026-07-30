import { auth } from '@/lib/auth'
import { getNote } from '@/lib/data/notes'
import { serializeNote } from '@/lib/markdown'
import { toSafeFilename } from '@/lib/filename'

// 파일 다운로드 응답이 목적인 Route Handler — PLAN.md의 "목록/상세용 API Route 금지"는
// 페이지 데이터 조회에 대한 규칙이고, 이런 첨부파일 응답에는 해당하지 않는다.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return new Response('Unauthorized', { status: 401 })

  const { id } = await params
  const note = await getNote(session.user.id, id)
  if (!note) return new Response('Not found', { status: 404 })

  const content = serializeNote(note)
  const filename = `${toSafeFilename(note.title, note.id)}.md`

  return new Response(content, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="note.md"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  })
}
