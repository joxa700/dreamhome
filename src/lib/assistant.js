import { supabase } from './supabase';

/*
 * AI assistant client. The "assistant" Edge Function turns a sentence into
 * filters and answers with real listings and products; this file only sends
 * the question. The Gemini key and the daily limit live on the server.
 */

export const MESSAGE_MAX = 500;
const HISTORY_MAX = 3;

export class AssistantError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

/**
 * `turns`: earlier answered questions, [{ text, plan }], oldest first.
 * → see supabase/functions/assistant/index.ts for the answer
 */
export async function askAssistant(message, turns = []) {
  const { data, error } = await supabase.functions.invoke('assistant', {
    body: { message, history: turns.slice(-HISTORY_MAX) },
  });
  if (!error) return data;

  const response = error.context;
  let body = null;
  if (typeof response?.json === 'function') body = await response.json().catch(() => null);
  if (body?.error) throw new AssistantError(body.error, body);
  // The function is not deployed yet.
  if (response?.status === 404) throw new AssistantError('not_ready');
  if (error.name === 'FunctionsFetchError') throw new AssistantError('network');
  throw new AssistantError('generic');
}

const ERROR_KEYS = {
  daily_limit: 'dailyLimit',
  ai_limit: 'aiLimit',
  ai_unavailable: 'unavailable',
  not_ready: 'notReady',
  message_long: 'tooLong',
  unauthorized: 'unauthorized',
  network: 'network',
};
export const assistantErrorKey = (code) => `assistant.errors.${ERROR_KEYS[code] ?? 'generic'}`;

/** Sending the same words again can help. */
export const canRetry = (code) => !['daily_limit', 'not_ready', 'message_long', 'unauthorized'].includes(code);
/** The catalogue is the way out while the assistant cannot answer. */
export const offersCatalog = (code) => ['daily_limit', 'ai_limit', 'ai_unavailable', 'not_ready'].includes(code);
