import config from '../../config/index.js';
import { t } from '../../locales/index.js';
import {
  generate, models, ROLE_AI, ROLE_HUMAN,
} from '../../services/gemini.js';
import { fetchAnswer, generateCompletion } from '../../utils/index.js';
import { COMMAND_BOT_CONTINUE, COMMAND_BOT_SEARCH } from '../commands/index.js';
import { updateHistory } from '../history/index.js';
import { getPrompt, setPrompt } from '../prompt/index.js';

// LINE text cannot render HTML. Preserve suggestion labels and direct destinations.
const suggestionsFor = (entry) => {
  if (!entry) return [];
  const decode = (s) => s.replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
  const pairs = entry.sdkBlob
    ? JSON.parse(Buffer.from(entry.sdkBlob, 'base64').toString('utf8'))
    : [...(entry.renderedContent || '').matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map(([, href, label]) => [decode(label.replace(/<[^>]+>/g, '').trim()), decode(href)]);
  if (!pairs.length) throw new Error('Missing search suggestions');
  return pairs.map(([name, uri]) => {
    if (!name || !/^https:\/\/\S+$/i.test(uri) || !URL.canParse(uri)) throw new Error('Invalid suggestion');
    return `${name}\n${uri}`;
  });
};

const sourcesFor = (grounding) => {
  const links = new Set();
  (grounding?.groundingChunks || []).forEach(({ web }) => {
    const uri = web?.uri;
    if (typeof uri !== 'string' || !/^https?:\/\/\S+$/i.test(uri) || !URL.canParse(uri)) return;
    links.add(uri);
  });
  return [...links];
};

const googleSearch = async (query, context) => {
  context.googleSearch = true;
  const model = models[context.mode] || models.flash;
  const result = await generate(
    model,
    [{ role: ROLE_HUMAN, parts: [{ text: query }] }],
    context,
    '使用 Google 搜尋查證，以使用者的語言簡潔回答。不要自行編造網址，來源由系統附加。',
    { search: true },
  );
  const links = sourcesFor(result.grounding);
  if (!links.length) return context.pushText('未取得可核對的網路來源，請換個關鍵字重試。');
  const suggestions = suggestionsFor(result.grounding.searchEntryPoint);
  const replies = [result.text];
  const lines = ['Google 搜尋來源', ...links];
  if (suggestions.length) lines.push('Google 搜尋建議', ...suggestions);
  let block = '';
  lines.forEach((line) => {
    if (block.length + line.length + 1 > 4900) {
      replies.push(block);
      block = '';
    }
    block = block ? `${block}\n${line}` : line;
  });
  replies.push(block);
  if (replies.length > 4 || replies.some((text) => text.length > 4900)) {
    return context.pushText('結果超出 LINE 訊息長度，請縮小搜尋範圍。');
  }
  replies.forEach((text) => context.pushOriginalText(text));
  return context;
};

const search = async (context) => {
  const query = context.commandInput(COMMAND_BOT_SEARCH);
  if (config.SEARCH_PROVIDER === 'off') return context.pushText('網路搜尋已關閉。');
  if (!query || /^[。！？.!?]+$/.test(query)) {
    return context.pushText('請輸入 /search 加上關鍵字，例如 /search 台北今天的天氣。搜尋可能產生額外費用。');
  }
  try {
    if (config.SEARCH_PROVIDER === 'gemini') {
      if (context.event.isGroup) return context.pushText('請私訊機器人使用 Google 搜尋。');
      return await googleSearch(query, context);
    }
    if (config.SEARCH_PROVIDER !== 'serpapi') return context.pushText('請檢查 SEARCH_PROVIDER 設定。');
    if (!config.SERPAPI_API_KEY) return context.pushText(t('__ERROR_MISSING_ENV')('SERPAPI_API_KEY'));
    const prompt = getPrompt(context.sessionId).copy();
    const { answer } = await fetchAnswer(query);
    prompt.write(ROLE_HUMAN, t('__COMPLETION_SEARCH')(answer || t('__COMPLETION_SEARCH_NOT_FOUND'), query)).write(ROLE_AI);
    const { text, isFinishReasonStop } = await generateCompletion({ prompt, context });
    prompt.patch(text);
    setPrompt(context.sessionId, prompt);
    updateHistory(context.id, (history) => history.write(config.BOT_NAME, text));
    const actions = isFinishReasonStop ? [] : [COMMAND_BOT_CONTINUE];
    return context.pushText(text, actions);
  } catch {
    return context.pushText('網路搜尋失敗，請稍後再試或檢查搜尋服務與模型權限。');
  }
};

export default (context) => context.hasCommand(COMMAND_BOT_SEARCH) && search(context);
