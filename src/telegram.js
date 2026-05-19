const TG_BASE = 'https://api.telegram.org';

export function makeTelegram({ botToken, channelId }) {
  async function send(text) {
    const url = `${TG_BASE}/bot${botToken}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: channelId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      if (res.status === 429) {
        const j = safeJson(body);
        const retry = j?.parameters?.retry_after ?? 5;
        const err = new Error(`Telegram 429, retry_after=${retry}s`);
        err.status = 429;
        err.retryAfter = retry;
        throw err;
      }
      const err = new Error(`Telegram ${res.status}: ${body.slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  async function sendAlert(token) {
    return send(formatAlert(token));
  }

  return { send, sendAlert };
}

function safeJson(s) { try { return JSON.parse(s); } catch { return null; } }

export function formatAlert(t) {
  const sym = escapeHtml(t.symbol || '?');
  const name = t.name ? ` (${escapeHtml(t.name)})` : '';
  const mc = fmtUsd(t.marketCap);
  const vol = fmtUsd(t.volume24h);
  const ch5 = fmtPct(t.priceChange5m);
  const ch1h = fmtPct(t.priceChange1h);
  const sm = t.smartMoneyCount || 0;
  const kol = t.kolCount || 0;
  const time = new Date().toISOString().slice(11, 19) + ' UTC';
  const gmgnUrl = `https://gmgn.ai/sol/token/${t.mint}`;
  const dsUrl = `https://dexscreener.com/solana/${t.mint}`;

  return [
    `🚨 <b>SIGNAL</b> — <b>$${sym}</b>${name}`,
    `💰 MC: ${mc}  |  Vol 24h: ${vol}`,
    `📈 5m: ${ch5}  |  1h: ${ch1h}`,
    `👥 Smart Money: ${sm}  |  KOLs: ${kol}`,
    `🔗 <a href="${gmgnUrl}">GMGN</a>  •  <a href="${dsUrl}">DexScreener</a>`,
    `⏱ ${time}`,
    `<code>${t.mint}</code>`,
  ].join('\n');
}

function fmtUsd(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

function fmtPct(p) {
  const n = (Number(p) || 0) * 100;
  const sign = n >= 0 ? '+' : '';
  return `${sign}${n.toFixed(1)}%`;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
