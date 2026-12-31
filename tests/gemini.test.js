import {
  afterEach, expect, jest, test,
} from '@jest/globals';
import { handleEvents, removePrompt } from '../app/index.js';
import { fetchContent } from '../services/line.js';
import { createEvents, MOCK_USER_01 } from './utils.js';

jest.mock('../services/line.js', () => ({
  ...jest.requireActual('../services/line.js'),
  fetchContent: jest.fn(),
}));

const send = async (text) => (await handleEvents(createEvents([text])))[0].messages;
const respond = (data) => global.fetch.mockResolvedValueOnce({ ok: true, json: async () => data });
const route = (choice) => respond({ answers: { route: { choice } }, usage: { total_input_tokens: 100 } });
const body = (index) => JSON.parse(global.fetch.mock.calls[index][1].body);
const output = (text) => respond({
  candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'hidden', thought: true }, { text }] } }],
  usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 30, thoughtsTokenCount: 20 },
});

afterEach(() => {
  removePrompt(MOCK_USER_01);
  jest.restoreAllMocks();
});

test.each([
  ['lite', 'gemini-3.5-flash-lite'],
  ['flash', 'gemini-3.8-flash'],
  ['helium', 'gemini-helium'],
  ['unknown', 'gemini-3.5-flash-lite'],
])('Decision routes %s using AI Studio only', async (choice, model) => {
  route(choice);
  output('收到');
  expect((await send('早安'))[0].text).toBe('收到');
  const base = 'https://generativelanguage.googleapis.com/v1beta/';
  expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([`${base}decisions`, `${base}models/${model}:generateContent`]);
  global.fetch.mock.calls.forEach(([, options]) => expect(options.headers['x-goog-api-key']).toBe('test-only'));
  expect(body(0).model).toBe('gemini-decision-2');
  expect(body(0).questions.route.type).toBe('choice');
  expect(body(1).contents.map(({ role }) => role)).toEqual(['user', 'model', 'user']);
  expect(body(1).systemInstruction.parts[0].text).toBeTruthy();
});

test('classifier timeout falls back and preserves the next turn', async () => {
  global.fetch.mockRejectedValueOnce(new Error('timeout'));
  output('上一則答案');
  await send('第一題');
  await send('接著呢');
  expect(global.fetch.mock.calls[1][0]).toContain('gemini-3.5-flash-lite');
  expect(body(2).input).toContain('上一則答案');
  expect(body(3).contents[3].parts[0].text).toBe('上一則答案');
});

test('overloaded model retries Lite once', async () => {
  route('helium');
  global.fetch.mockResolvedValueOnce({ ok: false, status: 429 });
  output('備援');
  expect((await send('分析資料'))[0].text).toBe('備援');
  expect(global.fetch.mock.calls[2][0]).toContain('gemini-3.5-flash-lite');
});

test('safety blocks never reroute', async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  route('flash');
  respond({ candidates: [{ finishReason: 'SAFETY' }] });
  expect((await send('測試'))[0].text).toContain('未能回覆');
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

test('disabled generation blocks both explicit and classified image requests', async () => {
  expect((await send('/draw cat'))[0].text).toContain('已關閉');
  route('image');
  expect((await send('幫我製作一張插畫'))[0].text).toContain('已關閉');
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('persistent and single turn commands bypass routing until auto', async () => {
  await send('/model helium');
  await send('/lite 簡單回答');
  await send('第二題');
  await send('/model auto');
  await send('第三題');
  expect(global.fetch.mock.calls[0][0]).toContain('gemini-3.5-flash-lite');
  expect(global.fetch.mock.calls[1][0]).toContain('gemini-helium');
  expect(global.fetch.mock.calls[2][0]).toContain('/decisions');
});

test('usage includes classification and reasoning', async () => {
  await send('/info on');
  route('lite');
  output('回答');
  const [, info] = await send('你好');
  expect(info.text).toContain('gemini-decision-2');
  expect(info.text).toContain('↑100 ↓50');
  expect(info.text).toContain('0.000165');
  await send('/info off');
});

test.each(['audio', 'image'])('LINE %s input is sent inline and not kept in history', async (type) => {
  const [event] = createEvents(['']);
  event.message = { type, id: '42' };
  fetchContent.mockResolvedValueOnce({ data: Buffer.from('media'), headers: { 'content-type': 'image/png' } });
  if (type === 'audio') output('早安');
  route('flash');
  output('回覆');
  const [result] = await handleEvents([event]);
  expect(result.messages[0].text).toBe('回覆');
  const request = body(type === 'audio' ? 0 : 1);
  expect(request.contents.at(-1).parts[1].inlineData).toEqual({
    mimeType: type === 'audio' ? 'audio/m4a' : 'image/png',
    data: 'bWVkaWE=',
  });
  if (type === 'audio') expect(body(1).input).toContain('早安');
  await send('再說一次');
  expect(global.fetch.mock.calls.at(-1)[1].body).not.toContain('bWVkaWE=');
});
