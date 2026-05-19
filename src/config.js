import 'dotenv/config';

function required(name) {
  const v = process.env[name];
  if (!v || v.startsWith('<')) {
    throw new Error(`Missing env var: ${name}. Set it in .env or Railway dashboard.`);
  }
  return v;
}

function num(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  if (Number.isNaN(n)) throw new Error(`Env var ${name} must be a number, got "${v}"`);
  return n;
}

export const config = {
  gmgnApiKey: required('GMGN_API_KEY'),
  telegramBotToken: required('TELEGRAM_BOT_TOKEN'),
  telegramChannelId: required('TELEGRAM_CHANNEL_ID'),

  scanIntervalMs: num('SCAN_INTERVAL_MS', 10_000),
  dedupTtlSeconds: num('DEDUP_TTL_SECONDS', 3600),

  filter: {
    kolMin: num('FILTER_KOL_MIN', 2),
    smartMoneyMin: num('FILTER_SMART_MONEY_MIN', 2),
    fiveMinChangeMin: num('FILTER_5M_CHANGE_MIN', 0.05),
  },

  dedupFile: process.env.DEDUP_FILE || '/data/alerts.json',
  chain: process.env.CHAIN || 'sol',
};
