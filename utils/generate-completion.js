import {
  answer, decide, ROLE_AI, ROLE_HUMAN,
} from '../services/gemini.js';
import generateImage from './generate-image.js';

export const complete = async ({
  prompt, context, continuation = false, allowDraw = false,
}) => {
  const [system, ...messages] = prompt.messages;
  const contents = messages.filter(({ role, content }) => role && content)
    .map(({ role, content }) => ({ role, parts: [{ text: content }] }));
  if (continuation || contents.at(-1)?.role === ROLE_AI) {
    contents.push({ role: ROLE_HUMAN, parts: [{ text: '接續上一則回答，避免重複。' }] });
  }
  const last = contents.at(-1);
  const input = last.parts[0].text;
  if (context.event.isImage) {
    const [header, data] = context.transcription.split(',');
    last.parts.push({ inlineData: { mimeType: header.slice(5, -7), data } });
  }
  const previous = contents.slice(2, -1).slice(-2).map(({ parts }) => parts[0].text).join('\n');
  const route = await decide(`背景：${previous.slice(-500)}\n最新需求：${input}`, context);
  if (route === 'image' && allowDraw && !context.event.isImage) {
    await generateImage({ prompt: input, context });
    return null;
  }
  return answer(route === 'image' ? 'lite' : route, contents, context, system.content);
};

export default complete;
