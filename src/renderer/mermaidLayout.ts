// Mermaid 的跨参与者注释可能只按参与者间距定宽，文字会超出深色背景。
// 根据渲染后的实际文字边界扩展背景，保留原文、换行和时序图布局。
export function fitSequenceNotes(svg: SVGSVGElement): void {
  const padding = 10
  let changed = false

  svg.querySelectorAll<SVGGElement>('g[data-et="note"]').forEach((group) => {
    const rect = group.querySelector<SVGRectElement>('rect.note')
    const labels = Array.from(group.querySelectorAll<SVGTextElement>('text.noteText'))
    if (!rect || labels.length === 0) return

    const box = rect.getBBox()
    let left = box.x
    let right = box.x + box.width
    labels.forEach((label) => {
      const text = label.getBBox()
      left = Math.min(left, text.x - padding)
      right = Math.max(right, text.x + text.width + padding)
    })
    if (left < box.x || right > box.x + box.width) {
      rect.setAttribute('x', String(left))
      rect.setAttribute('width', String(right - left))
      changed = true
    }
  })

  if (!changed || !svg.hasAttribute('viewBox')) return

  // 注释靠近图边缘时，背景扩展后也必须完整包含在 SVG 可见区域内。
  const view = svg.viewBox.baseVal
  const bounds = svg.getBBox()
  const left = Math.min(view.x, bounds.x - padding)
  const top = Math.min(view.y, bounds.y - padding)
  const right = Math.max(view.x + view.width, bounds.x + bounds.width + padding)
  const bottom = Math.max(view.y + view.height, bounds.y + bounds.height + padding)
  svg.setAttribute('viewBox', `${left} ${top} ${right - left} ${bottom - top}`)
}
