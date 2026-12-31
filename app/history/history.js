import config from '../../config/index.js';
import { t } from '../../locales/index.js';
import { addMark } from '../../utils/index.js';
import Message from './message.js';

const MAX_MESSAGES = config.APP_MAX_PROMPT_MESSAGES / 2;
const MAX_TOKENS = config.APP_MAX_PROMPT_TOKENS / 2;

class History {
  messages = [];

  /**
   * @returns {Message}
   */
  get lastMessage() {
    return this.messages.length > 0 ? this.messages[this.messages.length - 1] : null;
  }

  get tokenCount() {
    // Approximate local history budget only. API usage supplies billed counts.
    return Math.ceil(Buffer.byteLength(this.toString()) / 3);
  }

  erase() {
    if (this.messages.length > 0) {
      this.messages.pop();
    }
    return this;
  }

  /**
   * @param {string} role
   * @param {string} content
   */
  write(role, content) {
    if (this.messages.length >= MAX_MESSAGES || this.tokenCount >= MAX_TOKENS) {
      this.messages.shift();
    }
    this.messages.push(new Message({ role, content: addMark(content) }));
    return this;
  }

  /**
   * @param {string} content
   */
  patch(content) {
    if (this.messages.length < 1) return;
    this.messages[this.messages.length - 1].content += content;
  }

  toString() {
    return this.messages.map((record) => record.toString()).join('\n');
  }
}

export default History;
