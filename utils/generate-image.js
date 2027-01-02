import config from '../config/index.js';
import { generate } from '../services/gemini.js';

export const disabledMessage = '生圖功能目前已關閉，仍可傳送圖片請我分析。';

export default async ({ prompt, context }) => {
  if (!config.GEMINI_IMAGE_ENABLED) return context.pushText(disabledMessage);
  if (!config.BLOB_READ_WRITE_TOKEN) return context.pushText('生圖尚未設定圖片儲存空間。');
  const image = await generate(config.GEMINI_MODEL_IMAGE, [
    { role: 'user', parts: [{ text: prompt }] },
  ], context, null, { image: true });
  if (!image?.data) throw new Error('沒有收到生成的圖片。');
  const { default: sharp } = await import('sharp');
  const { put } = await import('@vercel/blob');
  const bytes = await sharp(Buffer.from(image.data, 'base64'))
    .resize({
      width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true,
    })
    .jpeg({ quality: 82 }).toBuffer();
  if (bytes.length > 1000000) throw new Error('圖片超過 LINE 預覽大小限制。');
  const { url } = await put('line/image.jpg', bytes, {
    token: config.BLOB_READ_WRITE_TOKEN,
    access: 'public',
    addRandomSuffix: true,
    contentType: 'image/jpeg',
  });
  return context.pushImage(url);
};
