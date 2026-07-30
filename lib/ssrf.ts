import 'server-only'
import { lookup } from 'node:dns/promises'
import { isIPv4, isIPv6 } from 'node:net'

// URL 자동 수집(og 스크래핑)은 "사용자가 준 주소를 서버가 대신 요청"하는 구조라 SSRF가 된다.
// PLAN.md § URL 자동 수집 참고. 여기서 막는 것: 사설/예약 IP 대역, 스킴 우회, 리다이렉트를 통한 우회.
// DNS rebinding(검사 시점과 접속 시점의 IP가 다른 경우)까지는 막지 않는다 — PLAN.md에 명시된 한계.

export class SsrfBlockedError extends Error {}

const BLOCKED_IPV4: Array<[string, number]> = [
  ['0.0.0.0', 8], // "이 네트워크" — 일부 OS에서 localhost로 취급
  ['10.0.0.0', 8],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // 클라우드 메타데이터 (169.254.169.254)
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
]

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number)
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
}

function isBlockedIPv4(ip: string): boolean {
  const target = ipv4ToInt(ip)
  return BLOCKED_IPV4.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
    return (target & mask) === (ipv4ToInt(base) & mask)
  })
}

// "::"로 압축된 IPv6 주소를 128비트 BigInt로 변환한다.
function ipv6ToBigInt(ip: string): bigint {
  let head = ip
  let tail = ''
  if (ip.includes('::')) {
    const idx = ip.indexOf('::')
    head = ip.slice(0, idx)
    tail = ip.slice(idx + 2)
  }
  const headParts = head ? head.split(':') : []
  const tailParts = tail ? tail.split(':') : []
  const missing = 8 - headParts.length - tailParts.length
  const allParts = [...headParts, ...Array(Math.max(missing, 0)).fill('0'), ...tailParts]

  let result = 0n
  for (const part of allParts) {
    result = (result << 16n) | BigInt(parseInt(part || '0', 16))
  }
  return result
}

// ::1(loopback), fc00::/7(유니크 로컬), fe80::/10(링크 로컬)
const BLOCKED_IPV6: Array<[bigint, number]> = [
  [ipv6ToBigInt('::1'), 128],
  [ipv6ToBigInt('fc00::'), 7],
  [ipv6ToBigInt('fe80::'), 10],
]

function isBlockedIPv6(ip: string): boolean {
  // IPv4-매핑 주소(::ffff:a.b.c.d)는 내부 IPv4로 다시 검사한다.
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  if (mapped) return isBlockedIPv4(mapped[1])

  const target = ipv6ToBigInt(ip)
  return BLOCKED_IPV6.some(([network, prefixLen]) => {
    const shift = BigInt(128 - prefixLen)
    return target >> shift === network >> shift
  })
}

async function assertSafeHost(rawHostname: string): Promise<void> {
  // URL.hostname은 IPv6 리터럴을 대괄호 포함 형태로 준다 (예: "[::1]").
  const hostname =
    rawHostname.startsWith('[') && rawHostname.endsWith(']')
      ? rawHostname.slice(1, -1)
      : rawHostname

  if (isIPv4(hostname)) {
    if (isBlockedIPv4(hostname)) throw new SsrfBlockedError(`차단된 IPv4 대역: ${hostname}`)
    return
  }
  if (isIPv6(hostname)) {
    if (isBlockedIPv6(hostname)) throw new SsrfBlockedError(`차단된 IPv6 대역: ${hostname}`)
    return
  }

  // 호스트명이면 DNS로 해석한 뒤 결과 IP를 검사한다.
  const results = await lookup(hostname, { all: true, verbatim: true })
  for (const { address, family } of results) {
    if (family === 4 && isBlockedIPv4(address)) {
      throw new SsrfBlockedError(`${hostname} → 차단된 IPv4 대역(${address})으로 해석됨`)
    }
    if (family === 6 && isBlockedIPv6(address)) {
      throw new SsrfBlockedError(`${hostname} → 차단된 IPv6 대역(${address})으로 해석됨`)
    }
  }
}

async function assertSafeUrl(urlStr: string): Promise<URL> {
  let url: URL
  try {
    url = new URL(urlStr)
  } catch {
    throw new SsrfBlockedError(`올바르지 않은 URL: ${urlStr}`)
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SsrfBlockedError(`허용되지 않은 스킴: ${url.protocol}`)
  }

  await assertSafeHost(url.hostname)
  return url
}

const DEFAULT_TIMEOUT_MS = 3000
const DEFAULT_MAX_BYTES = 1024 * 1024 // 1MB
const MAX_REDIRECTS = 3
const USER_AGENT = 'Mozilla/5.0 (compatible; mdnote-bot/1.0) fetchMetadata'

// 검증된 안전한 URL만 요청한다. 리다이렉트는 매 홉마다 다시 검사하고(우회 방지),
// 응답은 스트리밍으로 읽으며 상한을 넘으면 즉시 중단한다.
export async function safeFetch(
  urlStr: string,
  opts?: { timeoutMs?: number; maxBytes?: number }
): Promise<{ finalUrl: string; body: string }> {
  const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_BYTES

  let currentUrl = await assertSafeUrl(urlStr)

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': USER_AGENT },
    })

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location) throw new SsrfBlockedError('리다이렉트 응답에 Location 헤더가 없음')
      if (hop === MAX_REDIRECTS) throw new SsrfBlockedError('리다이렉트 횟수 초과')

      const nextUrl = new URL(location, currentUrl)
      currentUrl = await assertSafeUrl(nextUrl.toString()) // 매 홉마다 재검사
      continue
    }

    if (!res.body) return { finalUrl: currentUrl.toString(), body: '' }

    const reader = res.body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > maxBytes) {
          await reader.cancel()
          break
        }
        chunks.push(value)
      }
    } finally {
      reader.releaseLock()
    }

    const body = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf-8')
    return { finalUrl: currentUrl.toString(), body }
  }

  throw new SsrfBlockedError('리다이렉트 횟수 초과')
}
