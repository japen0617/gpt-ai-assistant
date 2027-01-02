import { expect, jest, test } from '@jest/globals';
import { handleEvents } from '../app/index.js';
import { getHistory } from '../app/history/index.js';
import { deploy } from '../services/vercel.js';
import { getSources } from '../app/repository/index.js';
import { createEvents, MOCK_USER_01, MOCK_USER_02 } from './utils.js';

jest.mock('../config/index.js', () => ({
  ...jest.requireActual('../config/index.js').default,
  LINE_ADMIN_IDS: ['000001'],
  LINE_ALLOWED_USER_IDS: ['000002'],
  VERCEL_DEPLOY_HOOK_URL: 'https://example.invalid/mock',
}));
jest.mock('../services/vercel.js', () => ({ deploy: jest.fn() }));

const send = async (input, id = MOCK_USER_02, group = undefined) => (
  (await handleEvents(createEvents([input], group, id)))[0].messages[0]
);

test('unknown users cannot consume AI, register or enter group history', async () => {
  const group = '000002';
  const events = createEvents(['/search test', '/model', 'hi', 'hi'], group, 'other');
  events[2].message.type = 'audio';
  events[3].message.type = 'image';
  expect(await handleEvents(events)).toHaveLength(4);
  expect(getSources().other).toBeUndefined();
  expect(getHistory(group).messages).toHaveLength(0);
  expect(global.fetch).not.toHaveBeenCalled();
  expect((await send('/whoami', 'other')).text).toContain('other');
  expect((await send('/whoami', 'other', group)).text).not.toContain('other');
  expect((await send('/restart', null)).text).toContain('識別');
});

test('only direct admin text may deploy, including localized aliases', async () => {
  expect((await send('/restart')).text).toContain('僅限');
  expect((await send('重新啟動')).text).toContain('僅限');
  expect((await send('AI Restart', MOCK_USER_01, '000002')).text).toContain('僅限');
  expect(deploy).not.toHaveBeenCalled();
  expect((await send('/RESTART', MOCK_USER_01)).text).toContain('正在');
  expect(deploy).toHaveBeenCalledTimes(1);
});

test('group controls and menu follow sender role', async () => {
  const group = '000002';
  const menu = await send('/command', MOCK_USER_02, group);
  expect(menu.template.actions).toHaveLength(3);
  expect(JSON.stringify(menu)).not.toMatch(/忘記|自動回覆|whoami/);
  expect((await send('閉嘴', MOCK_USER_02, group)).text).toContain('僅限');
  expect((await send('/forget', MOCK_USER_02, group)).text).toContain('僅限');
  expect((await send('/command', MOCK_USER_01, group)).template.actions).toHaveLength(4);
  expect((await send('/deactivate', MOCK_USER_01, group)).text).toContain('已關閉');
  expect((await send('/deactivate')).text).toContain('已關閉');
});
