import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { writeTableCells, type EditableTable } from './tableEditing'

export function TableEditor({ table, onClose, onApply }: {
  table: EditableTable
  onClose: () => void
  onApply: (source: string) => void
}): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null)
  const [values, setValues] = useState(() => table.rows.map((row) =>
    Array.from({ length: table.columns }, (_, column) => row.cells[column]?.trim() ?? '')
  ))

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  function renderRow(row: string[], rowIndex: number): ReactElement {
    const Cell = rowIndex === 0 ? 'th' : 'td'
    return <tr key={rowIndex}>{row.map((value, column) => (
      <Cell key={column}>
        <textarea
          aria-label={rowIndex === 0 ? `第 ${column + 1} 列表头` : `第 ${rowIndex} 行 · ${values[0][column] || `第 ${column + 1} 列`}`}
          rows={rowIndex === 0 ? 1 : 5}
          value={value}
          onChange={(event) => {
            const next = event.target.value
            setValues((previous) => previous.map((cells, index) =>
              index === rowIndex ? cells.map((cell, number) => number === column ? next : cell) : cells
            ))
          }}
        />
      </Cell>
    ))}</tr>
  }

  return (
    <dialog ref={dialog} className="table-editor" aria-labelledby="table-editor-title" onCancel={onClose}>
      <header>
        <h2 id="table-editor-title">编辑表格</h2>
        <p>Tab 切换单元格。支持 Markdown 格式，换行会合并为空格。</p>
      </header>
      <div className="table-editor__scroll">
        <table>
          <thead>{renderRow(values[0], 0)}</thead>
          <tbody>{values.slice(1).map((row, index) => renderRow(row, index + 1))}</tbody>
        </table>
      </div>
      <footer>
        <button className="secondary-button" type="button" onClick={onClose}>取消</button>
        <button className="primary-button" type="button" onClick={() => onApply(writeTableCells(table, values))}>应用到文档</button>
      </footer>
    </dialog>
  )
}
