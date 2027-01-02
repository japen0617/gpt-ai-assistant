import dotenv from 'dotenv';

const { env } = process;

dotenv.config({
  path: env.NODE_ENV ? `.env.${env.NODE_ENV}` : '.env',
});

const ids = (value) => value.split(',').map((id) => id.trim()).filter(Boolean);

const config = Object.freeze({
  APP_ENV: env.NODE_ENV || 'production',
  APP_DEBUG: env.APP_DEBUG === 'true' || false,
  APP_URL: env.APP_URL || null,
  APP_PORT: env.APP_PORT || null,
  APP_LANG: env.APP_LANG || 'zh_TW',
  APP_WEBHOOK_PATH: env.APP_WEBHOOK_PATH || '/webhook',
  APP_API_TIMEOUT: env.APP_API_TIMEOUT || 9000,
  APP_MAX_GROUPS: Number(env.APP_MAX_GROUPS) || 1000,
  APP_MAX_USERS: Number(env.APP_MAX_USERS) || 1000,
  APP_MAX_PROMPT_MESSAGES: Number(env.APP_MAX_PROMPT_MESSAGES) || 20,
  APP_MAX_PROMPT_TOKENS: Number(env.APP_MAX_PROMPT_TOKENS) || 8192,
  APP_INIT_PROMPT: env.APP_INIT_PROMPT || '',
  HUMAN_NAME: env.HUMAN_NAME || '',
  HUMAN_INIT_PROMPT: env.HUMAN_INIT_PROMPT || '',
  BOT_NAME: env.BOT_NAME || 'AI',
  BOT_INIT_PROMPT: env.BOT_INIT_PROMPT || '',
  BOT_TONE: env.BOT_TONE || '',
  BOT_DEACTIVATED: env.BOT_DEACTIVATED === 'true' || false,
  ERROR_MESSAGE_DISABLED: env.ERROR_MESSAGE_DISABLED === 'true' || false,
  VERCEL_ENV: env.VERCEL_ENV || null,
  VERCEL_TIMEOUT: env.VERCEL_TIMEOUT || env.APP_API_TIMEOUT,
  VERCEL_PROJECT_NAME: env.VERCEL_PROJECT_NAME || env.VERCEL_GIT_REPO_SLUG || null,
  VERCEL_TEAM_ID: env.VERCEL_TEAM_ID || null,
  VERCEL_ACCESS_TOKEN: env.VERCEL_ACCESS_TOKEN || null,
  VERCEL_DEPLOY_HOOK_URL: env.VERCEL_DEPLOY_HOOK_URL || null,
  GEMINI_API_KEY: env.GEMINI_API_KEY || '',
  GEMINI_ROUTER_MODEL: env.GEMINI_ROUTER_MODEL || 'gemini-decision-2',
  GEMINI_MODEL_SIMPLE: env.GEMINI_MODEL_SIMPLE || 'gemini-3.5-flash-lite',
  GEMINI_MODEL_STANDARD: env.GEMINI_MODEL_STANDARD || 'gemini-3.8-flash',
  GEMINI_MODEL_ADVANCED: env.GEMINI_MODEL_ADVANCED || 'gemini-helium',
  GEMINI_MODEL_IMAGE: env.GEMINI_MODEL_IMAGE || 'gemini-3.1-flash-lite-image',
  GEMINI_IMAGE_ENABLED: env.GEMINI_IMAGE_ENABLED === 'true',
  BLOB_READ_WRITE_TOKEN: env.BLOB_READ_WRITE_TOKEN || '',
  LINE_ADMIN_IDS: ids(env.LINE_ADMIN_IDS || ''),
  LINE_ALLOWED_USER_IDS: env.LINE_ALLOWED_USER_IDS ? ids(env.LINE_ALLOWED_USER_IDS) : null,
  SEARCH_PROVIDER: env.SEARCH_PROVIDER || (env.SERPAPI_API_KEY ? 'serpapi' : 'gemini'),
  LINE_TIMEOUT: env.LINE_TIMEOUT || env.APP_API_TIMEOUT,
  LINE_CHANNEL_ACCESS_TOKEN: env.LINE_CHANNEL_ACCESS_TOKEN || null,
  LINE_CHANNEL_SECRET: env.LINE_CHANNEL_SECRET || null,
  SERPAPI_TIMEOUT: env.SERPAPI_TIMEOUT || env.APP_API_TIMEOUT,
  SERPAPI_API_KEY: env.SERPAPI_API_KEY || null,
  SERPAPI_LOCATION: env.SERPAPI_LOCATION || 'tw',
});

export default config;
