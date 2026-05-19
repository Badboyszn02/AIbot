import { config } from './config.js';
import { makeClient } from './gmgn.js';
import { makeFilter } from './filter.js';
import { makeDedup } from './dedup.js';
import { makeTelegram } from './telegram.js';

const gmgn = makeClient(config.gmgnApiKey);
const matches = makeFilter(config.filter);
const dedup = makeDedup({ file: config.dedupFile, ttlSeconds: config.dedupTtlSeconds });
const tg = makeTelegram({ botToken: config.telegramBotToken, channelId: config.telegramChannelId });

let consecutive429 = 0;
let skipTicks = 0;

console.log(
  `scanner v1 | chain=${config.chain} | interval=${config.scanIntervalMs}ms | ` +
  `filter=KOL>=${config.filter.kolMin} SM>=${config.filter.smartMoneyMin} 5m>${config.filter.fiveMinChangeMin * 100}% | ` +
  `dedup=${config.dedupTtlSeconds}s | dedupFile=${config.dedupFile}`
);

async function tick() {
  if (skipTicks > 0) { skipTicks--; return; }

  const started = Date.now();
  let scanned = 0, matched = 0, alerted = 0, errors = 0;

  try {
    const [trending, newPairs] = await Promise.all([
      gmgn.getTrending(config.chain).catch(e => { errors++; logApiErr('trending', e); return []; }),
      gmgn.getNewPairs(config.chain).catch(e => { errors++; logApiErr('new_pairs', e); return []; }),
    ]);

    const merged = new Map();
    for (const t of [...trending, ...newPairs]) {
      if (t.mint && !merged.has(t.mint)) merged.set(t.mint, t);
    }
    scanned = merged.size;

    for (const token of merged.values()) {
      if (!matches(token)) continue;
      matched++;
      if (dedup.seenRecently(token.mint)) continue;

      try {
        await tg.sendAlert(token);
        dedup.markSeen(token.mint);
        alerted++;
        console.log(`[alert] ${token.symbol} ${token.mint} (SM=${token.smartMoneyCount} KOL=${token.kolCount} 5m=${(token.priceChange5m * 100).toFixed(1)}%)`);
      } catch (err) {
        errors++;
        if (err.status === 429) {
          skipTicks = Math.max(skipTicks, Math.ceil(err.retryAfter * 1000 / config.scanIntervalMs));
          console.warn(`[telegram] 429, backing off ${err.retryAfter}s`);
          break;
        }
        if (err.status >= 500 || !err.status) {
          dedup.markSeen(token.mint);
          console.warn(`[telegram] ${err.message} (marked seen anyway)`);
        } else {
          console.error(`[telegram] ${err.message} — fix config; NOT marking seen`);
        }
      }
    }

    if (Math.random() < 0.05) dedup.gc();
    consecutive429 = 0;
  } catch (err) {
    errors++;
    console.error(`[tick] ${err.message}`);
  }

  const dur = Date.now() - started;
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[tick ${ts}] scanned=${scanned} matched=${matched} alerted=${alerted} errors=${errors} dur=${dur}ms dedupSize=${dedup.size()}`);
}

function logApiErr(label, err) {
  if (err.status === 429) {
    consecutive429++;
    skipTicks = Math.min(6, 2 ** consecutive429);
    console.warn(`[gmgn ${label}] 429, skipping ${skipTicks} ticks`);
  } else if (err.status === 401 || err.status === 403) {
    skipTicks = Math.max(skipTicks, Math.ceil(60_000 / config.scanIntervalMs));
    console.error(`[gmgn ${label}] ${err.status} — check GMGN_API_KEY. Slowing to 60s.`);
  } else {
    console.warn(`[gmgn ${label}] ${err.message}`);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
  process.exit(1);
});

await tick();
setInterval(tick, config.scanIntervalMs);
