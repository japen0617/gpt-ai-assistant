import { expect, test } from '@jest/globals';
import { ENQUIRE_COMMANDS } from '../app/commands/index.js';
import { handleEvents } from '../app/index.js';
import { createEvents } from './utils.js';

const send = (text) => handleEvents(createEvents([text]));

test.each(ENQUIRE_COMMANDS)('resolves $text with its exact prompt', async (command) => {
  await send('原始內容');
  const [slash, english] = command.aliases;
  await send(`  ${slash.toUpperCase()}。  `);
  await send(english);
  await send(command.text);
  const requests = global.fetch.mock.calls.filter(([url]) => url.endsWith(':generateContent'));
  expect(requests).toHaveLength(4);
  requests.slice(1).forEach(([, options]) => {
    const { parts } = JSON.parse(options.body).contents.at(-1);
    expect(parts[0].text).toContain(command.prompt);
  });
});

test('similar text does not accidentally run a command', async () => {
  await send('/summary');
  await send('分析這個問題');
  await send('/restart-now');
  expect(global.fetch).toHaveBeenCalledTimes(6);
});
