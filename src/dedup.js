import fs from 'node:fs';
import path from 'node:path';

export function makeDedup({ file, ttlSeconds }) {
  let seen = load(file);

  function now() { return Math.floor(Date.now() / 1000); }

  function seenRecently(mint) {
    const ts = seen[mint];
    if (!ts) return false;
    return now() - ts < ttlSeconds;
  }

  function markSeen(mint) {
    seen[mint] = now();
    save(file, seen);
  }

  function gc() {
    const cutoff = now() - Math.max(ttlSeconds, 86_400);
    let removed = 0;
    for (const [mint, ts] of Object.entries(seen)) {
      if (ts < cutoff) { delete seen[mint]; removed++; }
    }
    if (removed > 0) save(file, seen);
    return removed;
  }

  return { seenRecently, markSeen, gc, size: () => Object.keys(seen).length };
}

function load(file) {
  try {
    if (!fs.existsSync(file)) return {};
    const raw = fs.readFileSync(file, 'utf8');
    const obj = JSON.parse(raw);
    return typeof obj === 'object' && obj !== null ? obj : {};
  } catch (err) {
    const bak = `${file}.bak`;
    try { fs.renameSync(file, bak); } catch {}
    console.warn(`[dedup] corrupt file, moved to ${bak}: ${err.message}`);
    return {};
  }
}

function save(file, obj) {
  const dir = path.dirname(file);
  try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file);
}
