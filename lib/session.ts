import { cache } from 'react'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'

// proxy.ts는 쿠키 존재 여부만 보는 낙관적 체크다(리다이렉트 편의용).
// 실제 인가는 여기서: Server Component/Action이 데이터에 손대기 직전 이걸 부른다.
export const requireUser = cache(async () => {
  const session = await auth()
  if (!session?.user?.id) {
    redirect('/login')
  }
  return session.user as { id: string; name?: string | null; email?: string | null; image?: string | null }
})
