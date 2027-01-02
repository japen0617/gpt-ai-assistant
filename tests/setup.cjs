process.env.GEMINI_API_KEY = 'test-only';
process.env.GEMINI_IMAGE_ENABLED = 'false';
process.env.VERCEL_ACCESS_TOKEN = '';
global.fetch = jest.fn(async (url) => ({
  ok: true,
  json: async () => (url.endsWith('/decisions')
    ? { answers: { route: { choice: 'lite' } }, usage: { total_input_tokens: 100 } }
    : { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'OK!' }] } }] }),
}));
process.env.LINE_ADMIN_IDS = '';
process.env.LINE_ALLOWED_USER_IDS = '';
process.env.SEARCH_PROVIDER = 'gemini';
process.env.VERCEL_DEPLOY_HOOK_URL = '';
