const inlineToken = /`([^`\n]+)`|\[([^\]\n]+)\]\(([^\s()]*(?:\([^\s()]*\)[^\s()]*)*)\)|(\*\*)(?=\S)(.+?\S|\S)\*\*|(\*)(?=\S)([^*]*?\S|\S)\*/g

function appendText(parent, value) {
  if (value) parent.append(document.createTextNode(value))
}

function appendInline(parent, value, allowLinks = true) {
  let offset = 0
  for (const match of value.matchAll(inlineToken)) {
    const [token, code, label, destination, bold, strong, italic, emphasis] = match
    appendText(parent, value.slice(offset, match.index))
    offset = match.index + token.length
    if (code !== undefined) {
      const element = document.createElement('code')
      element.textContent = code
      parent.append(element)
    } else if (label !== undefined) {
      let url
      if (allowLinks && /^https?:\/\//i.test(destination)) {
        try { url = new URL(destination) } catch {}
      }
      if (url && ['http:', 'https:'].includes(url.protocol)) {
        const anchor = document.createElement('a')
        anchor.href = url.href
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        appendInline(anchor, label, false)
        parent.append(anchor)
      } else appendText(parent, token)
    } else if (bold || italic) {
      const element = document.createElement(bold ? 'strong' : 'em')
      appendInline(element, bold ? strong : emphasis, allowLinks)
      parent.append(element)
    }
  }
  appendText(parent, value.slice(offset))
}

const fence = /^ {0,3}```([^\x60]*)$/
const closingFence = /^ {0,3}```\s*$/
const heading = /^ {0,3}(#{1,4})[ \t]+(.+)$/
const divider = /^ {0,3}(?:---|\*\*\*)\s*$/
const quote = /^ {0,3}>[ \t]?/
const bullet = /^ {0,3}([-*]|\d{1,9}\.)[ \t]+(.*)$/
const startsBlock = line => !line.trim() || [fence, heading, divider, quote, bullet].some(pattern => pattern.test(line))

export function renderMarkdown(source, { preview = false } = {}) {
  const fragment = document.createDocumentFragment()
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  for (let index = 0; index < lines.length;) {
    const line = lines[index++]
    if (!line.trim()) continue
    const title = line.match(heading)
    const item = line.match(bullet)
    if (fence.test(line)) {
      const body = []
      while (index < lines.length && !closingFence.test(lines[index])) body.push(lines[index++])
      if (index < lines.length) index++
      const pre = document.createElement('pre')
      const code = document.createElement('code')
      code.textContent = body.join('\n')
      pre.append(code)
      pre.tabIndex = 0
      fragment.append(pre)
    } else if (title) {
      const element = document.createElement('h' + title[1].length)
      appendInline(element, title[2].trim())
      fragment.append(element)
    } else if (divider.test(line)) {
      fragment.append(document.createElement('hr'))
    } else if (quote.test(line)) {
      const block = document.createElement('blockquote')
      appendInline(block, line.replace(quote, ''))
      while (index < lines.length && quote.test(lines[index])) {
        block.append(document.createElement('br'))
        appendInline(block, lines[index++].replace(quote, ''))
      }
      fragment.append(block)
    } else if (item) {
      const ordered = item[1].endsWith('.')
      const list = document.createElement(ordered ? 'ol' : 'ul')
      if (ordered) list.start = Number.parseInt(item[1], 10)
      let next = item
      while (next) {
        const entry = document.createElement('li')
        appendInline(entry, next[2])
        list.append(entry)
        next = lines[index]?.match(bullet)
        if (!next || next[1].endsWith('.') !== ordered) break
        index++
      }
      fragment.append(list)
    } else {
      const paragraph = document.createElement(preview ? 'span' : 'p')
      appendInline(paragraph, line)
      while (index < lines.length && !startsBlock(lines[index])) {
        paragraph.append(document.createElement('br'))
        appendInline(paragraph, lines[index++])
      }
      fragment.append(paragraph)
    }
  }
  return fragment
}
