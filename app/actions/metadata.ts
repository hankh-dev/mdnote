'use server'

import * as cheerio from 'cheerio'
import { requireUser } from '@/lib/session'
import { safeFetch } from '@/lib/ssrf'

export type UrlMetadata = {
  title: string | null
  description: string | null
  image: string | null
}

// og가 없거나 봇을 막는 사이트는 흔하다 — 실패해도 null을 반환해서 폼이 URL만으로도
// 저장을 계속할 수 있게 한다 (PLAN.md § URL 자동 수집). 에러를 던져 폼을 막지 않는다.
export async function fetchMetadata(url: string): Promise<UrlMetadata | null> {
  await requireUser() // Server Action은 공개 API 엔드포인트와 동일하게 취급한다

  try {
    const { finalUrl, body } = await safeFetch(url)
    const $ = cheerio.load(body)

    const title =
      $('meta[property="og:title"]').attr('content')?.trim() || $('title').first().text().trim() || null

    const description =
      $('meta[property="og:description"]').attr('content')?.trim() ||
      $('meta[name="description"]').attr('content')?.trim() ||
      null

    const rawImage = $('meta[property="og:image"]').attr('content')?.trim()
    const image = rawImage ? new URL(rawImage, finalUrl).toString() : null

    return { title, description, image }
  } catch {
    // SsrfBlockedError든 네트워크/타임아웃 에러든 동일하게 처리: 조용히 null.
    return null
  }
}
