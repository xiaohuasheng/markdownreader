import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export function resolveLocalLink(sourcePath: string, href: string): { path: string; anchor: string } {
  if (!sourcePath || typeof href !== 'string' || !href.trim() || href.startsWith('//')) {
    throw new Error('无法解析本地文档链接，请先保存当前文档。')
  }
  const target = new URL(href, pathToFileURL(sourcePath))
  if (target.protocol !== 'file:' || target.hostname) throw new Error('不支持此链接类型。')
  const targetPath = fileURLToPath(target)
  if (targetPath.includes('\0')) throw new Error('文件路径包含无效字符。')
  return { path: targetPath, anchor: decodeURIComponent(target.hash.slice(1)) }
}

export function resolveDocumentLink(sourcePath: string, href: string): { path: string; anchor: string } {
  const target = resolveLocalLink(sourcePath, href)
  if (!['.md', '.markdown', '.html', '.htm'].includes(path.extname(target.path).toLowerCase())) {
    throw new Error('仅支持打开 Markdown 和 HTML 文档。')
  }
  return target
}
