import { expect, test } from '@jest/globals';
import { handleEvents } from '../app/index.js';
import { createEvents } from './utils.js';

const send = async (text) => (await handleEvents(createEvents([text])))[0].messages;
const respond = (urls) => global.fetch.mockResolvedValueOnce({
  ok: true,
  json: async () => ({
    candidates: [{
      finishReason: 'STOP',
      content: { parts: [{ text: '搜尋結果' }] },
      groundingMetadata: { groundingChunks: urls.map((uri) => ({ web: { uri } })) },
    }],
  }),
});

test('menu opens non-billable help and settings', async () => {
  const [menu] = await send('指令');
  const actions = menu.quickReply.items.map(({ action }) => action.text);
  expect(actions).toEqual(expect.arrayContaining(['/model', '/info', '/search', '/whoami']));
  expect(actions).toHaveLength(12);
  expect((await send('/model'))[0].quickReply.items).toHaveLength(4);
  expect((await send('/info'))[0].quickReply.items).toHaveLength(2);
  expect((await send('/search'))[0].text).toContain('關鍵字');
  expect(global.fetch).not.toHaveBeenCalled();
});

test.each(['/SEARCH ', '搜尋', '查詢', '查找', 'Search '])('grounded search via %s', async (name) => {
  const url = 'https://example.org/post';
  respond([url, url, 'file:///bad', 'https://example.com/']);
  const [answer, sources] = await send(`${name}台北天氣？`);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [endpoint, options] = global.fetch.mock.calls[0];
  expect(endpoint).toContain('gemini-3.8-flash:generateContent');
  expect(JSON.parse(options.body)).toMatchObject({
    tools: [{ google_search: {} }],
    contents: [{ role: 'user', parts: [{ text: '台北天氣？' }] }],
  });
  expect(answer.text).toBe('搜尋結果');
  expect(sources.text.split('\n')).toEqual(['Google 搜尋來源', url, 'https://example.com/']);
});

test('no ungrounded answer or silent fallback on service failure', async () => {
  respond([]);
  expect((await send('/search xyz'))[0].text).toContain('未取得');
  global.fetch.mockResolvedValueOnce({ ok: false, status: 429 });
  expect((await send('/search xyz'))[0].text).toContain('失敗');
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('private search preserves suggestions, uses manual setting and never replays result', async () => {
  expect((await handleEvents(createEvents(['/search weather'], '000002')))[0].messages[0].text).toContain('私訊');
  await send('/model lite');
  await send('/info on');
  global.fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      candidates: [{
        finishReason: 'STOP',
        content: { parts: [{ text: '原始结果' }] },
        groundingMetadata: {
          groundingChunks: [{ web: { uri: 'https://example.org/source' } }],
          searchEntryPoint: { renderedContent: '<a class="chip" href="https://www.google.com/search?q=test&amp;x=1">Test</a>' },
        },
      }],
    }),
  });
  const [answer, links, info] = await send('/search test');
  expect(global.fetch.mock.calls[0][0]).toContain('flash-lite');
  expect(answer.text).toBe('原始结果');
  expect(links.text).toContain('Test\nhttps://www.google.com/search?q=test&x=1');
  expect(info.text).toContain('未含 Google');
  expect((await send('總結'))[0].text).toContain('沒有可處理');
  expect(global.fetch).toHaveBeenCalledTimes(1);
  await send('一般問答');
  expect(global.fetch.mock.calls[1][1].body).not.toMatch(/原始结果|search test/);
  await send('/model auto');
  await send('/info off');
});
