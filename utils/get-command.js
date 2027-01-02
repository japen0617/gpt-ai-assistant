import {
  ALL_COMMANDS, COMMAND_BOT_DRAW, COMMAND_BOT_SEARCH, COMMAND_BOT_TALK,
} from '../app/commands/index.js';

const acceptsInput = [COMMAND_BOT_DRAW, COMMAND_BOT_SEARCH, COMMAND_BOT_TALK];
const normalize = (text) => text.trim().replace(/[。！？.!?]+$/u, '').trim().toLowerCase();

export const matchCommand = (text, command) => {
  const value = normalize(text);
  return [command.text, ...command.aliases].find((name) => {
    const key = normalize(name);
    if (!key) return false;
    if (value === key) return true;
    if (!acceptsInput.includes(command) || !value.startsWith(key)) return false;
    return !/[a-z]$/i.test(key) || /\s/u.test(value[key.length]);
  });
};

export default (text) => ALL_COMMANDS.find((command) => matchCommand(text, command));
