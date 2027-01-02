import { models } from '../services/gemini.js';

const settings = new Map();

export const configure = (context) => {
  const { sessionId, event } = context;
  const prefs = settings.get(sessionId) || { mode: 'auto', info: false };
  context.mode = prefs.mode;
  context.info = prefs.info;
  if (!event.isText) return false;
  const input = event.text.trim();
  const once = input.match(/^\/(lite|flash|helium)\s+([\s\S]+)$/i);
  if (once) {
    context.mode = once[1].toLowerCase();
    [, , context.question] = once;
    return false;
  }
  const command = input.toLowerCase().match(/^\/(model|info)(?:\s+(.*))?$/);
  if (!command) return false;
  const [, name, value] = command;
  if (name === 'model') {
    if (value === 'auto' || Object.hasOwn(models, value)) prefs.mode = value;
    context.pushText(`目前模型：${models[prefs.mode] || '自動選擇'}\n/model auto | lite | flash | helium\n單次指定：/lite 問題、/flash 問題、/helium 問題`, ['auto', 'lite', 'flash', 'helium'].map((label) => ({ label, text: `/model ${label}` })));
  } else {
    if (['on', 'off'].includes(value)) prefs.info = value === 'on';
    context.pushText(`用量資訊：${prefs.info ? '開啟' : '關閉'}（/info on 或 /info off）`, [{ label: '顯示用量', text: '/info on' }, { label: '隱藏用量', text: '/info off' }]);
  }
  settings.set(sessionId, prefs);
  return true;
};

// Standard paid list prices per million tokens, excluding caching and free quotas.
const rates = {
  'gemini-decision-2': [0.1, 0],
  'gemini-3.5-flash-lite': [0.30, 2.50],
  'gemini-helium': [1.50, 7.50],
};

export const usageText = (context) => {
  let total = 0;
  const flashRate = Date.now() < Date.UTC(2027, 0, 1) ? [0.75, 3.75] : [1.50, 7.50];
  const lines = context.usage.map(({ model, input, output }) => {
    const price = model === 'gemini-3.8-flash'
      ? flashRate
      : rates[model];
    total += price ? (input * price[0] + output * price[1]) / 1000000 : NaN;
    return `${model} ↑${input ?? '?'} ↓${output ?? '?'}`;
  });
  if (context.fallback) lines.push('已使用備援模型');
  if (Number.isFinite(total)) lines.push(`本次牌價估計 US$${total.toFixed(6)}`);
  if (context.googleSearch) lines.push('估算未含 Google 搜尋費用');
  return lines.join('\n');
};
