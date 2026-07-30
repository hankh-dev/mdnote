import { Children, isValidElement, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

function hostname(url: string) {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

function LinkCard({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="my-2 flex items-center justify-between gap-2 rounded-md border border-gray-200 px-3 py-2 text-sm no-underline hover:border-gray-400 dark:border-gray-800"
    >
      <span className="truncate text-blue-500">{url}</span>
      <span className="shrink-0 text-xs text-gray-400">{hostname(url)}</span>
    </a>
  )
}

// remark-gfm의 autolink literal은 "단독 URL 한 줄"을 <p><a href="url">url</a></p>로 만든다.
// 그 문단(children이 딱 하나, <a>이고 링크 텍스트==href)만 카드로 바꾸고 나머지는 그대로 둔다.
const components: Components = {
  p({ children }) {
    const items = Children.toArray(children)
    if (items.length === 1) {
      const only = items[0]
      if (isValidElement(only) && only.type === 'a') {
        const props = only.props as { href?: string; children?: ReactNode }
        const text = Children.toArray(props.children).join('')
        if (props.href && text === props.href) {
          return <LinkCard url={props.href} />
        }
      }
    }
    return <p>{children}</p>
  },
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose prose-sm max-w-none dark:prose-invert">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
