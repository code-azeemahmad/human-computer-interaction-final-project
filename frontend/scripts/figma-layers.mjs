// Runs inside the page. Reads what is drawn and returns simple layers that the Figma plugin
// can rebuild: rectangles, lines of text, drawings and pictures, plus the clickable areas.

export function readLayers() {
  const round = (value) => Math.round(value * 10) / 10
  const isClear = (color) => color === 'transparent' || /, 0\)$/.test(color)
  const box = (rect) => ({
    x: round(rect.x + scrollX),
    y: round(rect.y + scrollY),
    w: round(rect.width),
    h: round(rect.height),
  })

  function boxLayers(element, style) {
    const area = box(element.getBoundingClientRect())
    const fill = isClear(style.backgroundColor) ? null : style.backgroundColor
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map((side) => ({
      width: parseFloat(style[`border${side}Width`]),
      color: style[`border${side}Color`],
    }))
    const drawn = sides.filter(({ width }) => width > 0)
    const isFrame = drawn.length === 4 && drawn.every(({ width }) => width === drawn[0].width)
    const layers = []
    if (fill || isFrame) {
      layers.push({
        type: 'rect',
        ...area,
        fill,
        radius: Math.min(parseFloat(style.borderTopLeftRadius) || 0, area.h / 2),
        stroke: isFrame ? drawn[0] : null,
        dashed: style.borderTopStyle === 'dashed',
      })
    }
    if (isFrame) return layers
    const [top, right, bottom, left] = sides
    const strips = [
      [top, { ...area, h: top.width }],
      [bottom, { ...area, y: area.y + area.h - bottom.width, h: bottom.width }],
      [left, { ...area, w: left.width }],
      [right, { ...area, x: area.x + area.w - right.width, w: right.width }],
    ]
    for (const [{ width, color }, strip] of strips) {
      if (width > 0 && !isClear(color))
        layers.push({ type: 'rect', ...strip, fill: color, radius: 0 })
    }
    return layers
  }

  const fontOf = (style) => ({
    size: parseFloat(style.fontSize),
    weight: Number(style.fontWeight),
    color: style.color,
    underline: style.textDecorationLine.includes('underline'),
  })

  /** One layer per line, so Figma never wraps text in a different place. */
  function textLayers(node, style) {
    const range = document.createRange()
    const lines = []
    for (let at = 0; at < node.data.length; at += 1) {
      range.setStart(node, at)
      range.setEnd(node, at + 1)
      const rect = range.getClientRects()[0]
      if (!rect) continue
      const last = lines.at(-1)
      if (last && Math.abs(last.top - rect.top) < 3) {
        last.text += node.data[at]
        last.right = Math.max(last.right, rect.right)
      } else {
        lines.push({
          text: node.data[at],
          left: rect.left,
          right: rect.right,
          top: rect.top,
          height: rect.height,
        })
      }
    }
    return lines
      .filter(({ text }) => text.trim())
      .map(({ text, left, right, top, height }) => ({
        type: 'text',
        text: text.trimEnd(),
        ...box(new DOMRect(left, top, right - left, height)),
        ...fontOf(style),
      }))
  }

  function inputLayers(element, style) {
    if (element.type === 'checkbox') {
      const color = getComputedStyle(document.documentElement).getPropertyValue(
        '--color-field-line',
      )
      const area = box(element.getBoundingClientRect())
      return [
        {
          type: 'rect',
          ...area,
          fill: 'rgb(255, 255, 255)',
          radius: 3,
          stroke: { width: 1, color },
        },
      ]
    }
    const isEmpty = element.value === ''
    const shown = isEmpty ? element.placeholder : element.value
    if (!shown) return []
    const text = element.type === 'password' ? '•'.repeat(shown.length) : shown
    const area = element.getBoundingClientRect()
    const height = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5
    const isTall = element.tagName === 'TEXTAREA'
    const y = isTall ? area.y + parseFloat(style.paddingTop) : area.y + (area.height - height) / 2
    const x = area.x + parseFloat(style.paddingLeft)
    const font = fontOf(style)
    const color = isEmpty ? getComputedStyle(element, '::placeholder').color : style.color
    const width = area.width - parseFloat(style.paddingLeft) * 2
    return [
      {
        type: 'text',
        text,
        ...box(new DOMRect(x, y, width, height)),
        ...font,
        color,
        wraps: isTall,
      },
    ]
  }

  function svgLayer(element, style) {
    const area = box(element.getBoundingClientRect())
    const copy = element.cloneNode(true)
    copy.removeAttribute('class')
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', area.w)
    copy.setAttribute('height', area.h)
    const svg = copy.outerHTML
      .replaceAll('currentColor', style.color)
      .replaceAll('inherit', 'Atkinson Hyperlegible Next')
    return { type: 'svg', ...area, svg }
  }

  const clicks = []
  function noteClick(element) {
    if (!element.matches('a, button, label, input[aria-label^=Search]') || element.disabled) return
    const name = element.getAttribute('aria-label') ?? element.textContent
    clicks.push({
      ...box(element.getBoundingClientRect()),
      name: name.replace(/\s+/g, ' ').trim(),
      href: element.getAttribute('href'),
      isInDialog: Boolean(element.closest('dialog')),
    })
  }

  /** Browsers draw positioned elements on top of their neighbours, whatever the source order. */
  function inPaintOrder(nodes) {
    const isPositioned = (node) =>
      node.nodeType === Node.ELEMENT_NODE && getComputedStyle(node).position !== 'static'
    const all = [...nodes]
    return [...all.filter((node) => !isPositioned(node)), ...all.filter(isPositioned)]
  }

  function read(element) {
    const style = getComputedStyle(element)
    if (!element.checkVisibility() || element.matches('.sr-only, option')) return []
    noteClick(element)
    if (element.tagName === 'svg') return [svgLayer(element, style)]
    if (element.tagName === 'IMG') {
      return [{ type: 'image', ...box(element.getBoundingClientRect()), src: element.src }]
    }
    if (element.matches('input, textarea')) {
      return [...boxLayers(element, style), ...inputLayers(element, style)]
    }
    const own = boxLayers(element, style)
    const inside = inPaintOrder(element.childNodes).flatMap((child) => {
      if (child.nodeType === Node.TEXT_NODE)
        return child.data.trim() ? textLayers(child, style) : []
      if (child.nodeType !== Node.ELEMENT_NODE || child.tagName === 'DIALOG') return []
      return read(child)
    })
    return [...own, ...inside]
  }

  const layers = read(document.body)
  const dialog = document.querySelector('dialog[open]')
  const height = dialog ? innerHeight : Math.max(innerHeight, document.documentElement.scrollHeight)
  if (dialog) {
    const shade = getComputedStyle(dialog, '::backdrop').backgroundColor
    layers.push({ type: 'rect', x: 0, y: 0, w: innerWidth, h: height, fill: shade, radius: 0 })
    layers.push(...read(dialog))
  }
  // Behind an open dialog nothing can be clicked.
  const active = dialog ? clicks.filter(({ isInDialog }) => isInDialog) : clicks
  const background = getComputedStyle(document.body).backgroundColor
  return {
    width: innerWidth,
    height,
    background,
    layers: layers.filter(({ y }) => y < height),
    clicks: active,
  }
}
