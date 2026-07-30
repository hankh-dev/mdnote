import JSZip from 'jszip'
import { auth } from '@/lib/auth'
import { listNotes } from '@/lib/data/notes'
import { serializeNote } from '@/lib/markdown'
import { toSafeFilename, dedupeFilenames } from '@/lib/filename'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return new Response('Unauthorized', { status: 401 })

  const userNotes = await listNotes(session.user.id)
  const zip = new JSZip()

  const items = dedupeFilenames(
    userNotes.map((n) => ({ id: n.id, category: n.category, filename: toSafeFilename(n.title, n.id) }))
  )

  userNotes.forEach((note, i) => {
    zip.file(items[i].path, serializeNote(note))
  })

  const buffer = await zip.generateAsync({ type: 'uint8array' })
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')

  // TS 5.7의 제네릭 Uint8Array<ArrayBufferLike>가 lib.dom.d.ts의 BlobPart(ArrayBuffer 고정)와
  // 구조적으로 안 맞는 알려진 문제. 런타임에서는 Uint8Array가 유효한 BlobPart라 캐스팅한다.
  return new Response(new Blob([buffer as unknown as BlobPart]), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="notes-${date}.zip"`,
    },
  })
}
