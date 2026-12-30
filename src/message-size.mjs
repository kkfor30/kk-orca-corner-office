export const messageLimit = 27_999

// Keep the same code point boundary for a receipt and a collapsed full reply.
export function replyPreview(text) {
  const limit = 500
  let end = 0, count = 0
  for (const point of text) {
    if (count === limit) return { text: text.slice(0, end), truncated: true }
    count++
    end += point.length
  }
  return { text, truncated: false }
}

// The worker sends a single native CLI argument. On Windows, quoting can
// expand it before CreateProcess sees it. Leave room for the executable and flags.
export function fitsMessage(text) {
  const value = text.trim()
  if (!value || value.includes('\0') || value.length > messageLimit) return false
  const escaped = value.match(/\\*"|\\+$/g)
  return value.length + (escaped?.reduce((size, part) => size + part.length, 0) ?? 0) < 30_000
}
