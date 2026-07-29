import { defineConfig } from 'drizzle-kit'

// drizzle-kit은 Next.js 런타임 밖에서 실행되는 CLI라 .env.local을 자동으로 읽지 않는다.
try {
  process.loadEnvFile('.env.local')
} catch {
  // 파일이 없으면 이미 설정된 환경변수(CI 등)를 그대로 사용
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set')
}

export default defineConfig({
  schema: './db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
})
