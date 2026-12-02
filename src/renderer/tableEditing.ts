type TableRow = {
  line: number
  leading: string
  cells: string[]
  trailing: string
}

export type EditableTable = {
  source: string
  rows: TableRow[]
  columns: number
}

function readRow(line: string, index: number): TableRow {
  let leading = line.match(/^\s*/)?.[0] ?? ''
  let trailing = line.match(/\s*$/)?.[0] ?? ''
  let body = line.trim()
  if (body.startsWith('|')) {
    leading += '|'
    body = body.slice(1)
  }
  if (body.endsWith('|') && !body.endsWith('\\|')) {
    trailing = '|' + trailing
    body = body.slice(0, -1)
  }
  // 与 Markdown-it 一致，反斜杠紧邻的竖线属于单元格内容。
  return { line: index, leading, cells: body.split(/(?<!\\)\|/), trailing }
}

export function readEditableTable(source: string, rowLines: number[], columns: number): EditableTable | null {
  const lines = source.split(/\r\n|\n|\r/)
  if (columns < 1 || rowLines.length === 0 || rowLines.some((line, index) =>
    !Number.isInteger(line) || line < 0 || line >= lines.length || (index > 0 && line <= rowLines[index - 1])
  )) return null
  return { source, columns, rows: rowLines.map((line) => readRow(lines[line], line)) }
}

export function writeTableCells(table: EditableTable, values: string[][]): string {
  const parts = table.source.split(/(\r\n|\n|\r)/)
  table.rows.forEach((row, rowIndex) => {
    const cells = [...row.cells]
    let changed = false
    values[rowIndex].forEach((value, column) => {
      const original = row.cells[column] ?? ''
      if (value === original.trim()) return
      while (cells.length <= column) cells.push(' ')
      const content = value.trim().replace(/\r\n|\n|\r/g, ' ').replace(/(?<!\\)\|/g, '\\|')
      // 分隔线前留空格，避免结尾反斜杠吞掉分隔线。
      cells[column] = ' ' + content + ' '
      changed = true
    })
    if (changed) {
      const leading = row.leading.endsWith('|') ? row.leading : row.leading + '|'
      const trailing = row.trailing.startsWith('|') ? row.trailing : '|' + row.trailing
      parts[row.line * 2] = leading + cells.join('|') + trailing
    }
  })
  return parts.join('')
}
