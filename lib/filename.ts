// URL엔 항상 id를 쓰므로(§ 라우트) 파일명 인코딩은 신경 쓸 필요가 없다. 한글은 그대로 둔다.
// 파일시스템 금지 문자와 제어문자만 제거한다.
export function toSafeFilename(title: string, id: string): string {
  const cleaned = title.replace(/[/\\:*?"<>|\x00-\x1f]/g, '').trim()
  return cleaned || id
}

// 같은 폴더(카테고리) 안에서 파일명이 겹치면 -{id}를 덧붙인다.
export function dedupeFilenames<T extends { category: string; filename: string; id: string }>(
  items: T[]
): Array<T & { path: string }> {
  const seenPerCategory = new Map<string, Set<string>>()

  return items.map((item) => {
    const seen = seenPerCategory.get(item.category) ?? new Set<string>()
    seenPerCategory.set(item.category, seen)

    let name = item.filename
    if (seen.has(name)) {
      name = `${item.filename}-${item.id}`
    }
    seen.add(name)

    return { ...item, path: `${item.category}/${name}.md` }
  })
}
