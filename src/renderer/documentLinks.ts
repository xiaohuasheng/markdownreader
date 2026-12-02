export type DocumentAnchorRequest = { path: string; anchor: string }

export function findDocumentAnchor(root: HTMLElement, anchor: string): HTMLElement | null {
  if (!anchor) return root
  const direct = Array.from(root.querySelectorAll<HTMLElement>('[id]')).find((element) => element.id === anchor)
  if (direct) return direct
  const counts = new Map<string, number>()
  return Array.from(root.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6')).find((heading) => {
    const text = heading.textContent?.trim() ?? ''
    const slug = text.toLowerCase().replace(/[^\p{L}\p{N}_\-\s]/gu, '').replace(/\s/g, '-')
    const count = counts.get(slug) ?? 0
    counts.set(slug, count + 1)
    return anchor === (count ? `${slug}-${count}` : slug) || anchor === text
  }) ?? null
}

export function bindDocumentLinks(
  root: HTMLElement,
  openLink: (href: string) => Promise<void>,
  jumpToAnchor: (anchor: string) => void,
  showError: (message: string) => void
): () => void {
  const click = (event: MouseEvent): void => {
    const link = (event.target as Element | null)?.closest('a[href]')
    if (!link || !root.contains(link) || event.button !== 0) return
    const href = link.getAttribute('href') ?? ''
    if (/^https?:\/\//i.test(href)) return
    event.preventDefault()
    try {
      if (href.startsWith('#')) jumpToAnchor(decodeURIComponent(href.slice(1)))
      else void openLink(href).catch((error: unknown) => showError(error instanceof Error ? error.message : '无法打开文档。'))
    } catch (error) {
      showError(error instanceof Error ? error.message : '无法定位章节。')
    }
  }
  root.addEventListener('click', click)
  return () => root.removeEventListener('click', click)
}

export function bindDocumentLinkMenu(
  root: HTMLElement,
  showMenu: (href: string, text: string) => Promise<void>,
  showError: (message: string) => void
): () => void {
  const contextMenu = (event: MouseEvent): void => {
    const link = (event.target as Element | null)?.closest('a[href]')
    if (!link || !root.contains(link)) return
    event.preventDefault()
    // 使用原始 href，而不是浏览器按应用页面地址解析后的 link.href。
    const href = link.getAttribute('href') ?? ''
    const text = link.textContent?.trim() || link.querySelector('img')?.getAttribute('alt') || href
    void showMenu(href, text).catch(() => showError('无法显示链接菜单。'))
  }
  root.addEventListener('contextmenu', contextMenu)
  return () => root.removeEventListener('contextmenu', contextMenu)
}
