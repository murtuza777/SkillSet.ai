import type { Fetcher } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    /** Service binding to the API worker (production). */
    API?: Fetcher;
    /** Where the API runs during development. Defaults to http://127.0.0.1:8787. */
    API_URL?: string;
  }
}

export {};
