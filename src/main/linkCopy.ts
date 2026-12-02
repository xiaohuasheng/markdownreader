import { resolveLocalLink } from './documentLink'

export type LinkCopyItem = { label: string; value: string | null }

export function getLinkCopyItems(sourcePath: string, href: string, text: string): LinkCopyItem[] {
  let fullPath: string | null = null
  try {
    fullPath = resolveLocalLink(sourcePath, href).path
  } catch {
    // 网页、未知协议及未保存文档中的相对链接不提供完整文件路径。
  }
  // 复制为普通 Markdown 链接，避免标签中的格式符号和路径括号破坏语法。
  const label = (text.trim() || href).replace(/\s+/g, ' ').replace(/[\\\[\]`*_]/g, '\\$&')
  const destination = href.replace(/\s/g, (character) => encodeURIComponent(character))
    .replace(/[<>]/g, (character) => encodeURIComponent(character))
    .replace(/[\\()]/g, '\\$&')
  return [
    { label: '复制链接地址', value: href },
    { label: '复制完整路径', value: fullPath },
    { label: '复制 Markdown 链接', value: `[${label}](${destination})` }
  ]
}
