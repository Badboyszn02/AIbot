const BASE = 'https://gmgn.ai/api/v1';

async function get(path, apiKey) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Accept': 'application/json',
      'User-Agent': 'gmgn-telegram-signals/1.0',
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`GMGN ${path} -> ${res.status}: ${body.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const json = await res.json();
  return json?.data ?? json;
}

export function makeClient(apiKey) {
  return {
    async getTrending(chain = 'sol') {
      const data = await get(`/rank/${chain}/swaps/1h?orderby=volume&direction=desc&limit=100`, apiKey);
      return normalizeList(data);
    },
    async getNewPairs(chain = 'sol') {
      const data = await get(`/pairs/${chain}/new_pairs?limit=100`, apiKey);
      return normalizeList(data);
    },
  };
}

function normalizeList(data) {
  const rows = Array.isArray(data) ? data : (data?.rank ?? data?.pairs ?? data?.list ?? []);
  return rows.map(normalizeToken).filter(t => t.mint);
}

function normalizeToken(r) {
  return {
    mint: r.address || r.token_address || r.mint || r.base_address,
    symbol: r.symbol || r.base_token_info?.symbol || '?',
    name: r.name || r.base_token_info?.name || '',
    marketCap: toNum(r.market_cap ?? r.fdv ?? r.usd_market_cap),
    volume24h: toNum(r.volume_24h ?? r.volume ?? r.usd_volume_24h),
    priceChange5m: toPct(r.price_change_percent5m ?? r.price_change_5m ?? r.change_5m),
    priceChange1h: toPct(r.price_change_percent1h ?? r.price_change_1h ?? r.change_1h),
    smartMoneyCount: toNum(r.smart_buy_24h ?? r.smart_money_count ?? r.smart_degen_count ?? r.smart_wallets),
    kolCount: toNum(r.kol_count ?? r.kol_buy_count ?? r.top_holder_kol_count),
    holderCount: toNum(r.holder_count ?? r.holders),
    raw: r,
  };
}

function toNum(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function toPct(v) {
  const n = toNum(v);
  return Math.abs(n) > 1.5 ? n / 100 : n;
}
