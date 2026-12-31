import { fetchContent } from '../services/line.js';

/**
 * @param {string} messageId
 * @returns {Promise<string>}
 */
const fetchImage = async (messageId) => {
  const { data, headers } = await fetchContent({ messageId });
  const mime = headers['content-type']?.split(';')[0] || 'image/jpeg';
  return `data:${mime};base64,${Buffer.from(data, 'binary').toString('base64')}`;
};

export default fetchImage;
