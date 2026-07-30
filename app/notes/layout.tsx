import { requireUser } from '@/lib/session'
import { listCategories } from '@/lib/data/notes'
import { CategoryNav } from '@/components/category-nav'

export default async function NotesLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const categories = await listCategories(user.id)

  return (
    <div className="flex min-h-screen">
      <CategoryNav categories={categories} userEmail={user.email} />
      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}
