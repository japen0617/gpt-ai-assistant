import {
  afterEach, expect, jest, test,
} from '@jest/globals';
import { createEvents } from './utils.js';

jest.mock('../utils/fetch-answer.js', () => jest.fn());

const previous = process.env;
afterEach(() => {
  process.env = previous;
  jest.resetModules();
});

const load = async (provider) => {
  jest.resetModules();
  process.env = { ...previous, SEARCH_PROVIDER: provider, SERPAPI_API_KEY: 'mock-only' };
  const { handleEvents } = await import('../app/index.js');
  return async (text) => (await handleEvents(createEvents([text])))[0].messages[0];
};

test('explicit off hides search and overrides old keys', async () => {
  const send = await load('off');
  expect(JSON.stringify(await send('/command'))).not.toContain('/search');
  expect((await send('/search test')).text).toContain('關閉');
  expect(global.fetch).not.toHaveBeenCalled();
});

test('existing SerpApi users keep their provider unless overridden', async () => {
  const send = await load('');
  const { default: lookup } = await import('../utils/fetch-answer.js');
  lookup.mockResolvedValue({ answer: 'mock result' });
  await send('/search 台北');
  expect(lookup).toHaveBeenCalledWith('台北');
  const request = JSON.parse(global.fetch.mock.calls.at(-1)[1].body);
  expect(request.tools).toBeUndefined();
  expect(request.contents.at(-1).parts[0].text).toContain('mock result');
});
