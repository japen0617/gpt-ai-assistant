import { generateImage } from '../../utils/index.js';
import { COMMAND_BOT_DRAW } from '../commands/index.js';

const draw = async (context) => {
  try {
    return await generateImage({ prompt: context.trimmedText.replace(/^\/draw\s*/i, ''), context });
  } catch (err) {
    return context.pushError(err);
  }
};

export default (context) => context.hasCommand(COMMAND_BOT_DRAW) && draw(context);
