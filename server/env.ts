export interface Env {
  DB: D1Database;
  /** The website itself. */
  ASSETS?: Fetcher;
  /** The Azure resource, for example https://my-name.openai.azure.com */
  AI_ENDPOINT: string;
  /** The name of the deployment in Azure, which can differ from the name of the model. */
  AI_MODEL: string;
  /** A secret. Never in a file. */
  AI_API_KEY?: string;
  /** Extra settings for the model as JSON. For example {"reasoning_effort":"low"}. */
  AI_OPTIONS?: string;
  /** Only in dev and tests: answers in place of Azure. */
  AI_FETCH?: typeof fetch;
  /** Dollars per million tokens, used to count what we spend. */
  AI_PRICE_IN: string;
  AI_PRICE_OUT: string;
  /** The most it may spend in a day and in a month (UTC), for everybody together. */
  AI_DOLLARS_PER_DAY: string;
  AI_DOLLARS_PER_MONTH: string;
  /** The most one visitor may use up in a day: for playing, and for new jobs. */
  AI_DOLLARS_PER_VISITOR: string;
  AI_DOLLARS_TO_INVENT: string;
  AI_CALLS_PER_VISITOR: string;
  MISSIONS_PER_VISITOR: string;
  /** New problems the AI invents for one visitor in a day. */
  FRESH_PER_VISITOR: string;
  /** So many different answers of the AI are kept for one and the same question. 0 keeps none. */
  AI_ANSWERS_KEPT: string;
  /** Stops an address that sends far too many requests, before they reach the database. */
  RUSH?: { limit: (of: { key: string }) => Promise<{ success: boolean }> };
  /** Opens /api/stats. Without it that page stays closed. */
  OWNER_KEY?: string;
}
