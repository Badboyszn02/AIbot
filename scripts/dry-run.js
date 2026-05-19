import { config } from '../src/config.js';
import { makeClient } from '../src/gmgn.js';
import { makeFilter } from '../src/filter.js';
import { formatAlert } from '../src/telegram.js';

const gmgn = makeClient(config.gmgnApiKey);
const matches = makeFilter(config.filter);

console.log(`DRY RUN — chain=${config.chain} — no Telegram messages will be sent\n`);

const [trending, newPairs] = await Promise.all([
  gmgn.getTrending(config.chain).catch(e => { console.error('trending:', e.message); return []; }),
  gmgn.getNewPairs(config.chain).catch(e => { console.error('new_pairs:', e.message); return []; }),
]);

const merged = new Map();
for (const t of [...trending, ...newPairs]) {
  if (t.mint && !merged.has(t.mint)) merged.set(t.mint, t);
}

console.log(`Scanned ${merged.size} unique tokens (${trending.length} trending + ${newPairs.length} new_pairs)\n`);

let hit = 0;
for (const t of merged.values()) {
  if (!matches(t)) continue;
  hit++;
  console.log('---');
  console.log(formatAlert(t).replace(/<[^>]+>/g, ''));
}
console.log(`\n${hit} token(s) would have been alerted.`);

if (merged.size > 0 && hit === 0) {
  console.log('\nSample token (for field-shape debugging):');
  const sample = merged.values().next().value;
  console.log(JSON.stringify({
    mint: sample.mint, symbol: sample.symbol, marketCap: sample.marketCap,
    volume24h: sample.volume24h, priceChange5m: sample.priceChange5m,
    smartMoneyCount: sample.smartMoneyCount, kolCount: sample.kolCount,
  }, null, 2));
}
