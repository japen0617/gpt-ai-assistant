import config from '../config/index.js';
import { SOURCE_TYPE_USER } from '../services/line.js';
import {
  COMMAND_SYS_DEPLOY, COMMAND_BOT_ACTIVATE, COMMAND_BOT_DEACTIVATE, COMMAND_BOT_FORGET,
} from './commands/index.js';

const groupControls = [COMMAND_BOT_ACTIVATE, COMMAND_BOT_DEACTIVATE, COMMAND_BOT_FORGET];

export const roleFor = (id) => {
  if (typeof id !== 'string' || !id.trim()) return 'denied';
  if (config.LINE_ADMIN_IDS.includes(id)) return 'admin';
  if (config.LINE_ALLOWED_USER_IDS && !config.LINE_ALLOWED_USER_IDS.includes(id)) return 'denied';
  return 'user';
};

export const checkAccess = (context) => {
  const { event, role, userId } = context;
  const direct = event.source.type === SOURCE_TYPE_USER;
  if (!direct && !(event.isGroup && event.groupId)) return '僅支援私訊及群組。';
  if (!userId) return '無法識別使用者。';
  if (event.isText && /^\/whoami$/i.test(event.text.trim())) {
    if (!direct) return '請私訊機器人輸入 /whoami。';
    const names = { admin: '管理員', user: '使用者', denied: '未授權' };
    return `${names[role]}\nLINE userId\n${userId}`;
  }
  if (role === 'denied') return '尚未取得使用權限，請聯絡管理員。';
  return null;
};

export const checkControls = (context) => {
  if (context.hasCommand(COMMAND_SYS_DEPLOY)) {
    if (context.role !== 'admin' || context.event.isGroup || !context.event.isText) {
      return '僅限管理員以文字私訊重新部署。';
    }
  }
  if (context.event.isGroup && context.role !== 'admin'
    && groupControls.some((command) => context.hasCommand(command))) {
    return '僅限管理員變更群組設定或清除群組紀錄。';
  }
  return null;
};
