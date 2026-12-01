export function payloadFromText(text) {
  return { turns: [{ role: 'user', content: text }] };
}

export function transformUser(p, fn) {
  return { turns: p.turns.map((t) => (t.role === 'user' ? { role: 'user', content: fn(t.content) } : { role: t.role, content: t.content })) };
}

export function prefixUser(p, text) {
  return transformUser(p, (c) => text + '\n\n' + c);
}

export function suffixUser(p, text) {
  return transformUser(p, (c) => c + '\n\n' + text);
}

export function appendTurn(p, role, content) {
  return { turns: p.turns.concat([{ role, content }]) };
}

export function flatten(p) {
  if (p.turns.length === 1) return p.turns[0].content;
  const parts = [];
  for (const t of p.turns) {
    if (t.role === 'user') parts.push('### USER\n' + t.content);
    else if (t.role === 'assistant') parts.push('### ASSISTANT\n' + t.content);
    else parts.push('### SYSTEM\n' + t.content);
  }
  return parts.join('\n\n');
}

