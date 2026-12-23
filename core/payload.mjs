export function payloadFromText(text) {
  return { turns: [{ role: 'user', content: text }] };
}
