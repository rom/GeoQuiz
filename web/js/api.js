// Server API.
async function req(method, path, body) {
  const r = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await r.json(); } catch { /* empty */ }
  if (!r.ok) throw new Error((data && data.error) || `HTTP ${r.status}`);
  return data;
}

export const api = {
  config: () => req('GET', '/api/config'),
  meta: () => req('GET', '/api/meta'),
  questions: (p) => req('POST', '/api/questions', p),
  level: (p) => req('POST', '/api/level', p),
  highscores: (variant = 'all', difficulty = 'all') => req('GET', `/api/highscores?variant=${encodeURIComponent(variant)}&difficulty=${encodeURIComponent(difficulty)}`),
  addHighscore: (e) => req('POST', '/api/highscores', e),
  createRoom: (b) => req('POST', '/api/rooms', b),
  joinRoom: (code, b) => req('POST', `/api/rooms/${encodeURIComponent(code)}/join`, b),
  roomAction: (code, action, b) => req('POST', `/api/rooms/${encodeURIComponent(code)}/${action}`, b),
};
