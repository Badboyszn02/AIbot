import { config } from '../src/config.js';
import { makeTelegram, formatAlert } from '../src/telegram.js';

const tg = makeTelegram({ botToken: config.telegramBotToken, channelId: config.telegramChannelId });

const fake = {
  mint: 'So11111111111111111111111111111111111111112',
  symbol: 'TEST',
  name: 'Smoke Test Token',
  marketCap: 1_250_000,
  volume24h: 450_000,
  priceChange5m: 0.124,
  priceChange1h: 0.34,
  smartMoneyCount: 4,
  kolCount: 3,
};

console.log('Sending test alert to channel', config.telegramChannelId, '...');
await tg.send(`🧪 <i>send-test.js</i> — if you see this, your bot + channel are wired up.\n\n` + formatAlert(fake));
console.log('OK');
