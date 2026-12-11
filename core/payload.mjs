export function payloadFromText(text) {
  return { turns: [{ role: 'user', content: text }] };
}

export function transformUser(p, fn) {
  return { turns: p.turns.map((t) => (t.role === 'user' ? { role: 'user', content: fn(t.content) } : { role: t.role, content: t.content })) };
}

export function prefixUser(p, text) {
  return transformUser(p, (c) => text + '\n\n' + c);
}
