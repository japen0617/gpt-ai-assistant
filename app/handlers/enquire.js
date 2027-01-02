import { TYPE_TRANSLATE } from '../../constants/command.js';
import { t } from '../../locales/index.js';
import { ROLE_AI, ROLE_HUMAN } from '../../services/gemini.js';
import { generateCompletion, getCommand } from '../../utils/index.js';
import { ALL_COMMANDS, COMMAND_BOT_CONTINUE, ENQUIRE_COMMANDS } from '../commands/index.js';
import Context from '../context.js';
import { getHistory, updateHistory } from '../history/index.js';
import { getPrompt, setPrompt, Prompt } from '../prompt/index.js';

const exec = (context) => {
  if (context.event.isImage || context.question) return false;
  const command = getCommand(context.trimmedText);
  if (!ENQUIRE_COMMANDS.includes(command)) return false;
  return (async () => {
    updateHistory(context.id, (history) => history.erase());
    const history = getHistory(context.id);
    if (!history.lastMessage) return context.pushText('目前沒有可處理的對話，請先傳送內容。');
    const reference = command.type === TYPE_TRANSLATE ? history.lastMessage.content : history.toString();
    const content = `${command.prompt}\n${t('__COMPLETION_QUOTATION_MARK_OPENING')}\n${reference}\n${t('__COMPLETION_QUOTATION_MARK_CLOSING')}`;
    const partial = (new Prompt()).write(ROLE_HUMAN, content);
    const prompt = getPrompt(context.sessionId).copy();
    prompt.write(ROLE_HUMAN, content).write(ROLE_AI);
    try {
      const { text, isFinishReasonStop } = await generateCompletion({ prompt: partial, context });
      prompt.patch(text);
      if (!isFinishReasonStop) prompt.write('', command.type);
      setPrompt(context.sessionId, prompt);
      const defaultActions = ALL_COMMANDS.filter(({ type }) => type === command.type);
      const actions = isFinishReasonStop ? defaultActions : [COMMAND_BOT_CONTINUE];
      context.pushText(text, actions);
    } catch (err) {
      context.pushError(err);
    }
    return context;
  })();
};

export default exec;
