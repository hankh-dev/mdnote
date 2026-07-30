# 마크다운 메모 + 북마크 서비스 — 구현 계획서

> 다른 세션에서 이어서 구현하기 위한 명세. 벗어나야 할 이유를 찾으면 임의로 바꾸지 말고 먼저 알릴 것.
> 2026-07-29

## 무엇을 만드는가

가입한 사용자가 자기 메모와 북마크를 관리하는 웹앱.

- 카테고리별 메모 (폴더 개념, 1단계)
- 본문은 마크다운, `.md`로 export / import
- URL 붙여넣으면 제목·썸네일 자동 수집

**모든 메모는 작성자 본인만 본다.** 공유·공개 기능 없음.

**지금은 가입을 열지 않는다.** 다중 사용자 구조로 만들되 초대한 사람만 쓴다. 덕분에 rate limit·약관·남용 대비가 전부 나중 일이 되고, 나중에 열 때 스키마는 그대로 쓸 수 있다.

## 원칙

1. **DB가 진실, md는 주고받는 형식.** 파일시스템 기반은 서버리스에서 불가능.
2. **export할 때 `id`를 frontmatter에 쓴다.** import를 멱등하게 만드는 장치. 없으면 재import가 복사본을 양산한다.
3. **`body`에는 frontmatter를 뺀 본문만.** 같은 정보를 두 곳에 두면 어긋난다.
4. **북마크는 별도 엔티티가 아니다.** `url` 컬럼이 있으면 북마크로 렌더.
5. **카테고리는 1단계 고정.** 깊이를 열면 "이거 어디 넣지" 고민이 생기고 안 쓰게 된다.
6. **소셜 로그인만** (구글). 비밀번호를 보관하지 않는다.
7. **에디터는 textarea + 미리보기.** WYSIWYG는 md 원본을 왜곡해 왕복을 깬다. MDX 아님.

## 스택

```
Next.js 16 (App Router) + TypeScript + Tailwind   create-next-app 기본값
Neon (Postgres) + Drizzle ORM
Auth.js (NextAuth v5) + @auth/drizzle-adapter  — Google
react-markdown + remark-gfm, gray-matter, cheerio, jszip, nanoid
```

조회는 Server Component에서, 변경은 Server Actions로. 목록·상세용 API Route는 만들지 않는다.

> **Next.js 16 관련 확인 사항 (2026-07-29 기준, 새 세션에서도 재확인할 것):**
> - **`middleware.ts`가 `proxy.ts`로 이름이 바뀌었다** (기능 동일, `export function proxy(req)` 또는 default export). `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md` 참고. 이 계획서 나머지에서 "미들웨어"라 쓴 부분은 전부 `proxy.ts`를 뜻한다.
> - **Auth.js v5는 아직 `beta` dist-tag로만 배포된다.** `npm install next-auth@beta` (latest 태그는 구버전 v4). 설치 시점에 `npm view next-auth@beta peerDependencies`로 `next ^16.0.0` 지원 여부를 다시 확인할 것.
> - `next.config.ts`에 `cacheComponents`를 켜지 않는다 — 이 프로젝트는 사용자별 동적 데이터가 대부분이라 켜는 순간 거의 모든 페이지에 `Suspense`/`use cache` 경계를 일일이 그어야 한다. 꺼진 상태(기본값)에서는 기존 `revalidatePath`/동적 렌더링 모델 그대로 동작한다.
> - `create-next-app`이 만든 `AGENTS.md`가 "코드 작성 전 `node_modules/next/dist/docs/`를 먼저 읽어라"고 명시한다 — 새 세션도 이 지시를 따를 것. 학습 데이터의 Next.js 지식과 실제 설치된 버전이 다를 수 있다.

## 스키마

인증 테이블(`users`/`accounts`/`sessions`/`verificationTokens`)은 **Auth.js 공식 Drizzle 어댑터 스키마를 그대로 복사**한다. 손으로 쓰면 컬럼명이 어긋나 조용히 깨진다.

```ts
export const notes = pgTable('notes', {
  id:        text('id').primaryKey(),               // nanoid
  userId:    text('user_id').notNull()
               .references(() => users.id, { onDelete: 'cascade' }),
  title:     text('title').notNull(),
  body:      text('body').notNull().default(''),    // frontmatter 제외
  category:  text('category').notNull().default('inbox'),
  url:       text('url'),                           // 있으면 북마크
  ogImage:   text('og_image'),
  ogDesc:    text('og_desc'),
  tags:      text('tags').array().notNull().default(sql`'{}'`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  userCategoryIdx: index().on(t.userId, t.category),
  userUpdatedIdx:  index().on(t.userId, t.updatedAt),
}))
```

카테고리 테이블은 만들지 않는다 — `SELECT DISTINCT category WHERE user_id = ?`가 곧 목록이다.

frontmatter 형식 (export/import 공용 계약):

```md
---
id: n_7xk29fq
title: Next.js 캐싱 변경점
category: dev
url: https://example.com/post     # 북마크가 아니면 생략
tags: [nextjs, cache]
created: 2026-07-20T10:11:00.000Z
updated: 2026-07-29T09:02:00.000Z
---
본문은 여기부터.
```

`user_id`는 frontmatter에 넣지 않는다. 소유권은 파일이 아니라 세션이 정한다.

## 지켜야 할 규칙 하나

다중 사용자 앱에서 제일 흔하고 제일 치명적인 버그가 `where user_id` 누락이다. 조심해서 막지 말고 구조로 막는다.

**`lib/data/notes.ts`만 `db`를 import한다.** 나머지 코드는 여기 함수만 쓴다.

```ts
listNotes(userId, opts?)   getNote(userId, id)      createNote(userId, input)
updateNote(userId, id, p)  deleteNote(userId, id)   listCategories(userId)
```

- `userId` 없는 시그니처를 만들지 않는다. `getNote(id)`가 하나라도 생기면 거기가 유출 지점이 된다.
- 단건 조회·수정·삭제는 `where(and(eq(id), eq(userId)))`. id로 꺼낸 뒤 코드에서 소유권을 비교하지 말 것.
- 남의 메모에는 403이 아니라 **404**. 403은 그 id가 존재한다는 정보를 준다.
- Server Action은 첫 줄에서 세션을 확인하고, **userId는 오직 세션에서만** 얻는다.

```ts
'use server'
export async function saveNote(input: NoteInput) {
  const session = await auth()
  if (!session?.user?.id) throw new Error('Unauthorized')
  return createNote(session.user.id, input)
}
```

`proxy.ts`(Next.js 16에서 `middleware.ts`를 대체하는 파일명, 기능은 동일)로도 보호하되, 그건 리다이렉트 편의 장치일 뿐 진짜 방어선은 위 세션 확인이다.

## 라우트

| 경로 | | |
|---|---|---|
| `/` | 공개 | 랜딩 + 로그인. 로그인 상태면 `/notes`로 |
| `/notes` `/notes/c/[category]` | 보호 | 목록 |
| `/notes/[id]` `/notes/[id]/edit` `/notes/new` | 보호 | 상세·편집·작성 |
| `/search?q=` | 보호 | 검색 |
| `/settings` | 보호 | export / import |

메모 URL은 slug가 아니라 `id` 기반. 제목을 바꿔도 링크가 안 깨진다.

## 기능

### URL 자동 수집

URL 입력란에서 포커스가 빠지면 Server Action이 메타데이터를 가져와 폼을 채운다.
파싱 우선순위: `og:title` → `<title>`, `og:description` → `meta[name=description]`, `og:image`(상대경로면 절대 URL로).

**사용자가 준 주소를 서버가 대신 요청하는 구조라 SSRF 방어가 필수다:**

- `http`/`https`만 허용
- DNS 해석 후 사설·예약 대역 차단 — `127/8` `10/8` `172.16/12` `192.168/16` `169.254/16`(클라우드 메타데이터), IPv6 `::1` `fc00::/7` `fe80::/10`
- `redirect: 'manual'`로 최대 3홉, **매 홉마다 위 검사를 다시** (첫 URL만 보면 리다이렉트로 우회된다)
- 타임아웃 3초, 응답 1MB 상한, 브라우저 같은 `User-Agent`

**실패해도 URL만으로 저장되어야 한다.** og가 없거나 봇을 막는 사이트는 흔하다. 조용히 빈 값을 반환하고 사용자가 제목을 직접 쓰게 둘 것. 에러로 폼을 막지 말 것.

### Export

단일 메모는 `.md` 다운로드, 전체는 `.zip` (본인 것만).

```
notes-20260729.zip
├── dev/nextjs-캐싱-변경점.md
└── link/rust-블로그.md
```

폴더가 카테고리다. 압축을 풀면 그대로 Obsidian vault가 되어야 한다. 파일명은 제목에서 파일시스템 금지 문자(`/ \ : * ? " < > |`, 제어문자)만 제거하고 **한글은 유지**한다(URL엔 id를 쓰므로 문제없다). 같은 카테고리에서 겹치면 `-{id}`, 비면 `{id}.md`.

### Import

`.md`와 `.zip`을 받는다. gray-matter로 파싱 후 upsert:

| frontmatter `id` | DB 상태 | 동작 |
|---|---|---|
| 있음 | **내** 메모 | update |
| 있음 | 없음 | 그 id로 insert (다른 기기에서 복원) |
| 있음 | **남의** 메모 | ⚠️ 새 id를 발급해 **내 메모로 insert** |
| 없음 | — | 새 id로 insert (Obsidian 등 외부 파일) |

**세 번째 줄이 보안 핵심.** 그냥 id로 upsert하면 남의 메모 id를 적은 md를 넣는 것만으로 그 메모를 덮어쓸 수 있다. 조회를 `where id AND user_id`로 걸고, 결과가 없는데 id가 전역에 존재하면 덮어쓰지 말고 새로 만든다.

카테고리 우선순위: zip 폴더 경로 > frontmatter > `'inbox'`
제목 우선순위: frontmatter `title` > 본문 첫 `# 헤딩` > 파일명

`updated`가 DB보다 오래된 항목이 있으면 바로 적용하지 말고 요약을 먼저 보여준다 — `신규 3, 갱신 9 / ⚠ 2개는 서버가 더 최신 [덮어쓰기][건너뛰기][사본으로]`. 조용히 자동 해결하지 말 것. 무엇이 사라지는지 알아야 다음에도 버튼을 누른다.

zip 항목 경로에 `..`나 절대경로가 있으면 거부(zip slip). 전체 크기·항목 수 상한도 둔다.

### 검색

`title`/`body`/`url`에 `ILIKE '%q%'` + `where user_id`. **tsvector를 처음부터 쓰지 말 것** — 수천 개까지는 ILIKE로 충분하고, 생성 컬럼·GIN 인덱스·한국어 형태소 문제가 따라온다.

## 구현 단계

각 단계가 끝나면 실제로 동작해야 한다. 브라우저에서 확인하고 넘어갈 것.

**1. 인증 + 스키마**
create-next-app → Neon + Drizzle 연결 → Auth.js v5 + Drizzle 어댑터 + Google OAuth → 스키마·마이그레이션 → 랜딩/로그인/로그아웃 + proxy.ts
✅ 로그인하면 `users`에 행이 생기고, 로그아웃 상태로 `/notes`에 가면 튕긴다.
→ *인증을 먼저 하는 이유: 나중에 붙이면 `user_id` 없는 데이터가 쌓여 마이그레이션이 얽힌다.*

**2. 읽기 + 쓰기**
`lib/data/notes.ts` → 시드(**서로 다른 유저 2명**에게 나눠 넣기) → 목록·상세·작성·편집·삭제 → 저장 후 `revalidatePath()`
✅ A로 로그인하면 A 메모만 보인다. **A 세션에서 B의 메모 id로 URL을 치면 404, update/delete 액션도 실패한다.**

**3. 북마크**
`lib/ssrf.ts`를 먼저 만들고 테스트 → `fetchMetadata` → URL 붙여넣기 자동 채움 → url 있는 메모는 카드로 렌더
✅ og가 있는 사이트와 **없는 사이트 둘 다** 저장된다. `http://169.254.169.254/`와 `http://localhost:3000/`은 거부된다.

**4. export / import**
frontmatter 합성·파싱 → 단일 md → 전체 zip → import + 위 upsert 표 → 충돌 요약 UI
✅ 내보낸 zip을 Obsidian에서 열 수 있고, 거기서 고친 걸 넣으면 **갱신**된다(복사본 아님). 같은 zip을 두 번 넣어도 결과가 같다. **B의 메모 id를 적은 md를 A가 넣으면 B 것은 그대로고 A의 새 메모가 생긴다.**

**5. 마무리**
검색 → 본문 속 단독 URL을 링크 카드로 → 태그 필터 → 배포(Vercel + Neon)
✅ 초대한 사람이 쓸 수 있다.

## 가입을 열기 전에 (그때 가서)

지금은 하지 않는다. 공개 전환 시점에만 필요하고, 스키마는 안 바뀐다.

- rate limit (og 스크래핑, import, 메모 생성) — Upstash Redis
- 사용자당 메모 수·본문 길이·업로드 크기 상한
- 계정 삭제 (cascade로 메모도 삭제. 삭제 전 "먼저 내보내기" 안내)
- `/terms`, `/privacy`

## 함정

- **`user_id` 스코프 누락** — 이 프로젝트 최대 위험. `lib/data/` 밖에서 `db`를 import하는 코드가 생기면 즉시 되돌릴 것.
- **import의 id 신뢰** — 위 표 세 번째 줄. 이 설계 고유의 함정이라 일반 튜토리얼에 안 나온다.
- **SSRF 리다이렉트 재검사 누락** — 첫 URL만 검사하는 실수가 흔하다.
- **캐싱** — 사용자별 데이터가 정적 캐시에 굳으면 남에게 보일 수 있다. Server Action마다 `revalidatePath()`, 미심쩍으면 `export const dynamic = 'force-dynamic'`. 성능보다 정확성 우선.
- **`body`에 frontmatter 섞기** — gray-matter의 `content`만 저장한다. 어기면 export 때 frontmatter가 중첩된다.
- **OAuth 리다이렉트 URI** — 로컬과 프로덕션을 각각 등록. 배포 후 로그인 실패 원인 1순위.

## 안 만드는 것

공유·공개 링크·팀 · 이메일+비밀번호 로그인 · 카테고리 중첩 · 파일 첨부 · 실시간 동기화·PWA · 버전 히스토리 · 결제 · 네이티브 앱

## 환경변수

```
DATABASE_URL                            # Neon
AUTH_SECRET                             # npx auth secret
AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET
```

`.env.local`이 `.gitignore`에 있는지 확인 (create-next-app 기본에 포함).

## 진행 상황 (2026-07-30 기준)

- **Phase 1 완료**: Neon 연결, Auth.js v5 + Google OAuth, 스키마/마이그레이션, 랜딩/로그인/`/notes` 스텁 + `proxy.ts` 보호. 실제 구글 로그인 → `user`/`account`/`session` row 생성, 로그아웃 후 `/notes` 접근 시 `/login` 리다이렉트까지 브라우저로 검증 완료.
- **Phase 2 완료**: `lib/data/notes.ts`(§ 지켜야 할 규칙 하나 그대로 구현), `db/seed.ts`(userA=실제 구글 계정, userB=가상 유저로 격리 테스트용 시드), 목록(`/notes`, `/notes/c/[category]`)·상세(`/notes/[id]`)·작성(`/notes/new`)·편집(`/notes/[id]/edit`)·삭제, `components/markdown.tsx`(react-markdown + remark-gfm, `@tailwindcss/typography` 추가 설치함), `components/note-editor.tsx`(textarea + 실시간 미리보기). 브라우저로 작성→편집→삭제 전체 흐름과, A 세션에서 B의 메모 id 접근 시 404 + update/delete 시 DB 레벨 영향 행 0개까지 검증 완료.
- **Phase 3 완료**: `lib/ssrf.ts`(사설/예약 IPv4·IPv6 대역 차단, 스킴 검증, 리다이렉트 매 홉 재검사, 스트리밍으로 응답 1MB 상한, 타임아웃 3초), `app/actions/metadata.ts`(`fetchMetadata` — 실패 시 조용히 null), `note-editor.tsx`에 URL blur 시 자동 채움 + og 이미지 미리보기, `note-card.tsx`/상세 페이지에 북마크 카드 렌더. 검증: `169.254.169.254`·`localhost`·`127.0.0.1`·`10/8`·`192.168/16`·`::1`·`fe80::/10`·`fc00::/7`·`file:`·`ftp:` 전부 차단, `https://example.com`은 허용 (react-server 조건으로 실행한 독립 스크립트로 확인). 브라우저에서 실제 og 있는 사이트(nextjs.org) 자동 채움과, og 스크래핑이 차단된 URL도 폼이 안 막히고 URL만으로 저장되는 것 둘 다 확인.
- **Phase 4 완료**: `lib/markdown.ts`(frontmatter 합성/파싱), `lib/filename.ts`(안전한 파일명 + 카테고리별 중복 처리), `lib/data/notes.ts`에 `noteIdExistsForAnyUser`(소유권 분기용 유일한 예외 — userId로 안 거르는 함수) 추가. Export: `/notes/[id]/export`(단일 md), `/settings/export`(전체 zip, 카테고리=폴더) — 둘 다 Route Handler(다운로드 응답이라 "목록/상세 API 금지" 규칙과 무관). Import: `previewImportAction`(DB 미기록, insert-new/insert-with-id/update/conflict 분류) → `/settings` UI에서 신규/갱신/충돌 카운트 확인 → `applyImportAction`(overwrite/skip/copy). zip slip 방어, 크기·항목 수 상한 포함.
  - 브라우저 왕복 테스트(실제 다운로드 파일로 진행): 단일 노트 export → 같은 파일 재import 시 "갱신"으로 인식되고 복사본 안 생김(개수 불변) 확인. 같은 파일 3번째 import 시 서버 `updated_at`이 이미 갱신되어 있어 "충돌"로 정확히 감지됨(의도된 동작) → "덮어쓰기" 선택 시 정상 처리, 여전히 복사본 없음.
  - **소유권 가드 검증**: B의 메모 id를 적은 가짜 md를 A가 import → "갱신"이 아니라 "신규"로 분류됨. 적용 후 B의 원본은 완전히 그대로, A에게는 **새로 발급된 id**로 별도 메모 생성됨 (요청한 id를 덮어쓰지 않음).
  - zip export의 폴더 구조(카테고리별)와 한글 파일명은 `ditto`(Finder가 실제 사용하는 도구)와 우리 앱의 JSZip 재파싱 둘 다에서 정상 확인. macOS 커맨드라인 `unzip`(구식 Info-ZIP)만 EFS UTF-8 플래그를 못 읽어 깨지는데, 이는 우리 코드가 아니라 그 레거시 도구의 알려진 한계.
- **Phase 5 완료**: `/search`(ILIKE + user 스코프, 사이드바 포함), `/notes/t/[tag]`(`lib/data/notes.ts`에 `arrayContains` 사용한 `listNotesByTag` 추가) + 태그를 클릭 가능한 링크로 변경(note-card는 카드 전체가 이미 Link라 태그만 별도 Link로 분리해 앵커 중첩 방지). `components/markdown.tsx`에 커스텀 `p` 렌더러 — remark-gfm autolink로 만들어진 "문단 전체가 URL 하나뿐"인 경우만 링크 카드로, 문장에 섞인 URL이나 `[text](url)`은 그대로 밑줄 링크 유지. 브라우저에서 셋 다(단독 URL만 카드화, 태그 클릭 시 필터, 검색) 확인.
  - 프로덕션 빌드(`next build`, 실제 env로) 통과, 전체 라우트 정상 생성 확인.
  - GitHub 저장소 `hankh-dev/mdnote`(공개) 생성 및 push 완료. `.env.local`이 git 이력에 한 번도 포함된 적 없음을 커밋 로그로 재확인 후 공개로 전환.
- **다음: 실제 Vercel 배포** — 사용자 계정 필요. Vercel 대시보드에서 `hankh-dev/mdnote` import → 환경변수(`DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`) 등록 → 배포 후 나온 도메인을 Google Cloud Console의 승인된 리디렉션 URI에 `https://{도메인}/api/auth/callback/google` 형태로 추가 등록. 이 두 단계(Vercel 프로젝트 생성, Google 콘솔 리디렉션 URI 추가)는 사용자가 직접 해야 한다.
