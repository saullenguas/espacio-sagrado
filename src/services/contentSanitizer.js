import DOMPurify from 'dompurify'

const LESSON_CONTENT_CONFIG = {
  ALLOWED_TAGS: [
    'p',
    'strong',
    'em',
    'h2',
    'h3',
    'ul',
    'ol',
    'li',
    'blockquote',
    'br',
  ],
  ALLOWED_ATTR: [],
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: ['script', 'style', 'iframe', 'form', 'input'],
  FORBID_ATTR: ['onclick', 'onerror', 'onload', 'onmouseover', 'style'],
}

export const sanitizeLessonContent = (content) => {
  if (!content || typeof content !== 'string') return ''
  return DOMPurify.sanitize(content, LESSON_CONTENT_CONFIG)
}
