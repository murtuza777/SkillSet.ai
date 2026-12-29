export interface Env {
  AI: Ai;
  DB: D1Database;
  /** off | workers-ai | openai | anthropic. "openai" is any service that speaks the same language. */
  AI_PROVIDER: string;
  AI_MODEL: string;
  AI_BASE_URL?: string;
  AI_API_KEY?: string;
  /** Extra settings as JSON, only for "openai". For example {"reasoning_effort":"low"}. */
  AI_OPTIONS?: string;
  /** Dollars per million tokens, used to count what we spend. */
  AI_PRICE_IN: string;
  AI_PRICE_OUT: string;
  AI_DOLLARS_PER_DAY: string;
  AI_CALLS_PER_VISITOR: string;
  MISSIONS_PER_VISITOR: string;
  /** Opens /api/stats. Without it that page stays closed. */
  OWNER_KEY?: string;
}
