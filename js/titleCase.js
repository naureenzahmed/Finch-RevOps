// Capitalizes a title: every word but the small ones, which are only capitalized at the start or end.
// Words that already have a capital, HTML tags and codes like &amp; are left as they are.
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'nor', 'of', 'in', 'on', 'at', 'to', 'by', 'for', 'from', 'with', 'as', 'per', 'vs']);

export function titleCase(title) {
  const parts = String(title).split(/(<[^>]*>|&#?\w+;|[\p{L}\d][\p{L}\d’']*)/u);
  const words = parts.map((_, i) => i).filter((i) => /^[\p{L}\d]/u.test(parts[i]));
  return parts.map((p, i) => {
    const edge = i === words[0] || i === words[words.length - 1];
    return words.includes(i) && p === p.toLowerCase() && (edge || !SMALL.has(p)) ? p[0].toUpperCase() + p.slice(1) : p;
  }).join('');
}
