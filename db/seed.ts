// 격리 테스트용 시드. 실행: npm run db:seed
// 실제 구글 계정으로 로그인한 유저(A)에 메모 몇 개를 넣고,
// 가상의 유저(B)를 만들어 별도 메모를 넣는다 — A 세션에서 B의 메모가 절대 보이면 안 된다.
//
// lib/data/notes.ts는 일부러 'server-only'로 막혀 있어 (Next.js 런타임 밖인) 이 스크립트에서는
// import할 수 없다. 그래서 여기서만 db에 직접 insert한다 — 오프라인 도구라 D9 규칙(요청 처리
// 경로는 lib/data/notes.ts만 거친다) 대상이 아니다.
import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { db } from './index'
import { users } from './schema/auth'
import { notes, type NewNote } from './schema/notes'

async function insertNote(input: Omit<NewNote, 'id'>) {
  await db.insert(notes).values({ id: `n_${nanoid()}`, ...input })
}

async function main() {
  const [userA] = await db.select().from(users).where(eq(users.email, 'hankh.dev@gmail.com')).limit(1)

  if (!userA) {
    throw new Error(
      'hankh.dev@gmail.com 계정을 찾을 수 없다. 먼저 구글 로그인을 한 번 해서 실제 유저를 만들어 둘 것.'
    )
  }

  let [userB] = await db.select().from(users).where(eq(users.email, 'seed-user-b@example.com')).limit(1)
  if (!userB) {
    ;[userB] = await db
      .insert(users)
      .values({ name: 'Seed User B', email: 'seed-user-b@example.com' })
      .returning()
  }

  await insertNote({
    userId: userA.id,
    title: 'Next.js 16 프록시 노트',
    body: '`middleware.ts`가 `proxy.ts`로 바뀌었다. 기능은 동일.',
    category: 'dev',
    tags: ['nextjs'],
  })
  await insertNote({
    userId: userA.id,
    title: '드리즐 ORM 메모',
    body: 'Postgres + neon-http 드라이버로 연결.',
    category: 'dev',
    tags: ['drizzle', 'postgres'],
  })
  await insertNote({
    userId: userA.id,
    title: '읽을 아티클',
    body: '나중에 읽을 것.',
    category: 'read',
    url: 'https://example.com/article',
    tags: [],
  })

  await insertNote({
    userId: userB.id,
    title: 'B의 비밀 메모 — A에게 보이면 버그',
    body: '이 메모는 userB 소유다.',
    category: 'inbox',
    tags: [],
  })

  console.log('시드 완료')
  console.log('User A:', userA.id, userA.email)
  console.log('User B:', userB.id, userB.email)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => process.exit(0))
