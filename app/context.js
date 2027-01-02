import { AxiosError } from 'axios';
import config from '../config/index.js';
import { t } from '../locales/index.js';
import {
  MESSAGE_TYPE_IMAGE, MESSAGE_TYPE_TEXT, SOURCE_TYPE_GROUP, SOURCE_TYPE_USER,
} from '../services/line.js';
import {
  addMark,
  convertText,
  fetchAudio,
  fetchImage,
  fetchGroup,
  fetchUser,
  generateTranscription,
} from '../utils/index.js';
import {
  Command, COMMAND_BOT_FORGET, COMMAND_BOT_RETRY, COMMAND_BOT_SEARCH,
} from './commands/index.js';
import { checkAccess, checkControls, roleFor } from './access.js';
import { matchCommand } from '../utils/get-command.js';
import { configure } from './model-settings.js';
import { updateHistory } from './history/index.js';
import {
  ImageMessage, Message, TemplateMessage, TextMessage,
} from './messages/index.js';
import { Bot, Event, Source } from './models/index.js';
import { getSources, setSources } from './repository/index.js';

class Context {
  /**
   * @type {Event}
   */
  event;

  /**
   * @type {Source}
   */
  source;

  /**
   * @type {string}
   */
  transcription;

  /**
   * @type {Array<Message>}
   */
  messages = [];

  /**
   * @param {Event} event
   */
  constructor(event) {
    this.event = event;
    this.role = roleFor(event.userId);
    this.deadline = Date.now() + 45000;
    this.usage = [];
  }

  get sessionId() {
    return this.event.isGroup ? `${this.groupId}:${this.userId}` : this.userId;
  }

  get id() {
    if (this.event.isGroup) return this.event.source.groupId;
    return this.event.source.userId;
  }

  /**
   * @returns {string}
   */
  get replyToken() {
    return this.event.replyToken;
  }

  /**
   * @returns {string}
   */
  get groupId() {
    return this.event.groupId;
  }

  /**
   * @returns {string}
   */
  get userId() {
    return this.event.userId;
  }

  /**
   * @returns {string}
   */
  get trimmedText() {
    if (this.event.isText) {
      if (this.question) return addMark(this.question);
      const text = this.event.text.replaceAll('　', ' ').trim();
      return addMark(this.hasBotName ? text.slice(config.BOT_NAME.length).trim() || text : text);
    }
    if (this.event.isAudio) {
      const text = this.transcription.replace(config.BOT_NAME, '').trim();
      return addMark(text);
    }
    if (this.event.isImage) {
      return this.transcription.trim();
    }
    return '?';
  }

  get hasBotName() {
    if (this.event.isText) {
      const text = this.event.text.replaceAll('　', ' ').trim().toLowerCase();
      return text.startsWith(config.BOT_NAME.toLowerCase());
    }
    if (this.event.isAudio) {
      const text = this.transcription.toLowerCase();
      return text.startsWith(config.BOT_NAME.toLowerCase());
    }
    return false;
  }

  async initialize() {
    try {
      const denial = checkAccess(this);
      if (denial) return this.pushText(denial);
      this.validate();
      await this.register();
      if (configure(this)) return this;
    } catch (err) {
      return this.pushError(err);
    }
    if (this.event.isAudio) {
      try {
        await this.transcribeAudio();
      } catch (err) {
        return this.pushError(err);
      }
    }
    if (this.event.isImage) {
      try {
        await this.transcribeImage();
      } catch (err) {
        return this.pushError(err);
      }
    }
    const denial = checkControls(this);
    if (denial) return this.pushText(denial);
    if (config.SEARCH_PROVIDER !== 'serpapi' && this.hasCommand(COMMAND_BOT_SEARCH)) return this;
    updateHistory(this.id, (history) => history.write(this.source.name, this.event.isImage ? '[圖片]' : this.trimmedText));
    return this;
  }

  /**
   * @throws {Error}
   */
  validate() {
    const sources = getSources();
    const groups = Object.values(sources).filter(({ type }) => type === SOURCE_TYPE_GROUP);
    const users = Object.values(sources).filter(({ type }) => type === SOURCE_TYPE_USER);
    if (this.event.isGroup && !sources[this.groupId] && groups.length >= config.APP_MAX_GROUPS) {
      throw new Error(t('__ERROR_MAX_GROUPS_REACHED'));
    }
    if (!sources[this.userId] && users.length >= config.APP_MAX_USERS) {
      throw new Error(t('__ERROR_MAX_USERS_REACHED'));
    }
  }

  async register() {
    const sources = getSources();
    const newSources = {};
    if (this.event.isGroup && !sources[this.groupId]) {
      const { groupName } = await fetchGroup(this.groupId);
      newSources[this.groupId] = new Source({
        type: SOURCE_TYPE_GROUP,
        name: groupName,
        bot: new Bot({
          isActivated: !config.BOT_DEACTIVATED,
        }),
      });
    }
    if (!sources[this.userId]) {
      const { displayName } = await fetchUser(this.userId);
      newSources[this.userId] = new Source({
        type: SOURCE_TYPE_USER,
        name: displayName,
        bot: new Bot({
          isActivated: !config.BOT_DEACTIVATED,
        }),
      });
    }
    Object.assign(sources, newSources);
    if (Object.keys(newSources).length > 0) await setSources(sources);
    this.source = new Source(sources[this.id]);
  }

  async transcribeAudio() {
    const buffer = await fetchAudio(this.event.messageId);
    const { text } = await generateTranscription({ buffer, context: this });
    this.transcription = convertText(text);
  }

  async transcribeImage() {
    const base64String = await fetchImage(this.event.messageId);
    this.transcription = base64String;
  }

  /**
   * @param {Object} param
   * @param {string} param.text
   * @param {Array<string>} param.aliases
   * @returns {boolean}
   */
  hasCommand(command) {
    return !this.event.isImage && !this.question && Boolean(matchCommand(this.trimmedText, command));
  }

  commandInput(command) {
    const raw = this.event.isText ? this.event.text : this.transcription;
    const input = (this.hasBotName ? raw.trim().slice(config.BOT_NAME.length) : raw).trim();
    const name = matchCommand(input, command);
    return name ? input.slice(name.length).trim() : '';
  }

  visibleActions(actions) {
    return actions.filter((action) => {
      if (this.event.isGroup && config.SEARCH_PROVIDER === 'gemini' && action.text === '/search') return false;
      if (this.event.isGroup && action.text === '/whoami') return false;
      return action !== COMMAND_BOT_FORGET || !this.event.isGroup || this.role === 'admin';
    });
  }

  pushOriginalText(text) {
    this.messages.push(new TextMessage({ text }));
    return this;
  }

  /** Add a LINE text reply, splitting long answers when necessary. */
  pushText(text, actions = []) {
    if (!text) return this;
    if (text.length > 4900 && this.messages.length < 3) {
      const split = /[\uD800-\uDBFF]/.test(text[4899]) ? 4899 : 4900;
      this.pushText(text.slice(0, split));
      return this.pushText(text.slice(split), actions);
    }
    const message = new TextMessage({
      type: MESSAGE_TYPE_TEXT,
      text: convertText(text.length > 4900 ? `${text.slice(0, 4899)}…` : text),
    });
    message.setQuickReply(this.visibleActions(actions));
    this.messages.push(message);
    return this;
  }

  /**
   * @param {string} url
   * @param {Array<Command>} actions
   * @returns {Context}
   */
  pushImage(url, actions = []) {
    if (!url) return this;
    const message = new ImageMessage({
      type: MESSAGE_TYPE_IMAGE,
      originalContentUrl: url,
      previewImageUrl: url,
    });
    message.setQuickReply(this.visibleActions(actions));
    this.messages.push(message);
    return this;
  }

  /**
   * @param {string} url
   * @param {Array<Command>} buttons
   * @param {Array<Command>} actions
   * @returns {Context}
   */
  pushTemplate(text, buttons = [], actions = []) {
    if (!text) return this;
    const message = new TemplateMessage({
      text,
      actions: buttons,
    });
    message.setQuickReply(this.visibleActions(actions));
    this.messages.push(message);
    return this;
  }

  /**
   * @param {AxiosError} err
   * @returns {Context}
   */
  pushError(err) {
    this.error = err;
    console.log(this.error.message);
    if (err.code === 'ECONNABORTED') {
      if (config.ERROR_MESSAGE_DISABLED) return this;
      return this.pushText(t('__ERROR_ECONNABORTED'), [COMMAND_BOT_RETRY, COMMAND_BOT_FORGET]);
    }
    if (err.response?.status >= 500) {
      if (config.ERROR_MESSAGE_DISABLED) return this;
      return this.pushText(t('__ERROR_UNKNOWN'), [COMMAND_BOT_RETRY, COMMAND_BOT_FORGET]);
    }
    if (err.config?.baseURL) this.pushText(`${err.config.method.toUpperCase()} ${err.config.baseURL}${err.config.url}`);
    if (err.response) this.pushText(`Request failed with status code ${err.response.status}`);
    this.pushText(err.message);
    return this;
  }
}

export default Context;
