import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Next.js 16: 이 파일은 예전의 middleware.ts와 동일한 역할이다 (이름만 바뀜).
// 여기서 하는 건 "로그인 안 한 사람을 /login으로 보내는" 편의용 리다이렉트일 뿐이다.
// 진짜 방어선은 각 Server Action/데이터 접근 함수 안의 세션 확인이다 (PLAN.md 참고).
export function proxy(request: NextRequest) {
  const sessionCookie =
    request.cookies.get('authjs.session-token') ??
    request.cookies.get('__Secure-authjs.session-token')

  if (!sessionCookie) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/notes/:path*', '/search/:path*', '/settings/:path*'],
}
