import type MarkdownIt from 'markdown-it'
import type Token from 'markdown-it/lib/token.mjs'

// 按可见字符估算 em 宽度：中文和全角字符约占一个字宽，拉丁字符约占半个。
function textWidth(text: string): number {
  return Math.max(...text.split('\n').map((line) =>
    Array.from(line).reduce((width, character) => width + (/[^\u0000-\u00ff]/.test(character) ? 1 : 0.6), 0)
  ), 0)
}

function visibleText(token: Token): string {
  if (!token.children) return token.content
  return token.children.map((child) => {
    if (child.type === 'softbreak' || child.type === 'hardbreak') return '\n'
    if (child.type === 'image') return child.content
    return child.nesting === 0 ? child.content : ''
  }).join('')
}

export function tableLayout(md: MarkdownIt): void {
  md.core.ruler.after('inline', 'table_layout', (state) => {
    let cells: { token: Token; column: number }[] = []
    let widths: number[] = []
    let column = 0
    let inTable = false
    for (let index = 0; index < state.tokens.length; index += 1) {
      const token = state.tokens[index]
      if (token.type === 'table_open') {
        inTable = true
        cells = []
        widths = []
      } else if (inTable && token.type === 'tr_open') {
        column = 0
      } else if (inTable && (token.type === 'th_open' || token.type === 'td_open')) {
        const content = state.tokens[index + 1]
        widths[column] = Math.max(widths[column] ?? 0, textWidth(visibleText(content)))
        cells.push({ token, column })
        column += 1
      } else if (token.type === 'table_close') {
        for (const cell of cells) {
          const preferred = Math.min(28, Math.max(2, Math.ceil(widths[cell.column])))
          const minimum = preferred <= 8 ? preferred : Math.min(10, Math.ceil(preferred / 2))
          // 只追加内部计算的数字，不把文档内容拼入样式。
          cell.token.attrSet('style', `${cell.token.attrGet('style') ?? ''};min-width:${minimum}em;width:${preferred}em`)
        }
        inTable = false
      }
    }
  })
  md.renderer.rules.table_open = (tokens, index, _options, env) => {
    const token = tokens[index]
    const lines: number[] | undefined = env.tableSourceLines
    const rows: number[] = []
    if (lines && token.level === 0) {
      for (let cursor = index + 1; cursor < tokens.length && tokens[cursor].type !== 'table_close'; cursor += 1) {
        const row = tokens[cursor]
        if (row.type === 'tr_open' && row.map) rows.push(lines[row.map[0]])
      }
    }
    const button = rows.length
      ? `<button class="markdown-table-edit" type="button" data-table-rows="${rows.join(',')}">编辑表格</button>`
      : ''
    return button + '<div class="markdown-table-scroll" tabindex="0" role="region" aria-label="表格，可横向滚动"><table>\n'
  }
  md.renderer.rules.table_close = () => '</table></div>\n'
}
