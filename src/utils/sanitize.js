import DOMPurify from "dompurify"

const SANITIZE_CACHE_LIMIT = 400
const sanitizeCache = new Map()

const PURIFY_CONFIG = {
  ALLOWED_TAGS: ["b", "i", "em", "strong", "p", "br", "ul", "ol", "li", "span", "div", "small", "hr"],
  ALLOWED_ATTR: ["class", "style"]
}

/**
 * Sanitiza HTML para uso seguro com dangerouslySetInnerHTML (com cache LRU).
 */
export function sanitizeHtml(html) {
  if (!html || typeof html !== "string") return ""

  if (sanitizeCache.has(html)) {
    const cached = sanitizeCache.get(html)
    sanitizeCache.delete(html)
    sanitizeCache.set(html, cached)
    return cached
  }

  const clean = DOMPurify.sanitize(html, PURIFY_CONFIG)
  sanitizeCache.set(html, clean)

  if (sanitizeCache.size > SANITIZE_CACHE_LIMIT) {
    sanitizeCache.delete(sanitizeCache.keys().next().value)
  }

  return clean
}

export function safeInnerHtml(html) {
  return { dangerouslySetInnerHTML: { __html: sanitizeHtml(html) } }
}