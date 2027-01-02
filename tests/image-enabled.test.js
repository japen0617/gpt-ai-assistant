import { expect, jest, test } from '@jest/globals';
import { put } from '@vercel/blob';
import sharp from 'sharp';
import { handleEvents } from '../app/index.js';
import { createEvents } from './utils.js';

jest.mock('@vercel/blob', () => ({ put: jest.fn() }));
jest.mock('../config/index.js', () => ({
  ...jest.requireActual('../config/index.js').default,
  GEMINI_IMAGE_ENABLED: true,
  BLOB_READ_WRITE_TOKEN: 'mock-token',
}));

test('enabled draw menu stays within LINE quick reply limit', async () => {
  const [reply] = await handleEvents(createEvents(['/command']));
  expect(reply.messages[0].quickReply.items).toHaveLength(13);
});

test('opt-in draw produces a LINE-compatible JPEG without real uploads', async () => {
  const png = await sharp({
    create: {
      width: 10, height: 10, channels: 3, background: 'green',
    },
  }).png().toBuffer();
  const url = 'https://example.org/preview.jpg';
  put.mockResolvedValueOnce({ url });
  global.fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      candidates: [{
        finishReason: 'STOP',
        content: { parts: [{ inlineData: { data: png.toString('base64') } }] },
      }],
    }),
  });
  const [result] = await handleEvents(createEvents(['/draw 森林']));
  expect(global.fetch.mock.calls[0][0]).toContain('gemini-3.1-flash-lite-image');
  expect(put).toHaveBeenCalledTimes(1);
  expect((await sharp(put.mock.calls[0][1]).metadata()).format).toBe('jpeg');
  expect(result.messages[0]).toMatchObject({ originalContentUrl: url, previewImageUrl: url });
});
