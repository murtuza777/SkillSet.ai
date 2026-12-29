import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextRequest, NextResponse } from "next/server";

/**
 * The browser only ever talks to this app. Tokens live in httpOnly cookies here and
 * are added to requests on their way to the API.
 */
const ACCESS_COOKIE = "skillset_access";
const REFRESH_COOKIE = "skillset_refresh";
const LOCAL_API = "http://127.0.0.1:8787";

interface Tokens {
  accessToken: string;
  refreshToken: string;
  refreshTokenTtlSeconds: number;
}

interface Payload {
  success?: boolean;
  data?: Partial<Tokens> & Record<string, unknown>;
}

const callApi = async (
  request: NextRequest,
  path: string,
  options: { method?: string; body?: string; accessToken?: string; refreshToken?: string } = {},
) => {
  const { env } = await getCloudflareContext({ async: true });
  const headers = new Headers({ "content-type": "application/json" });
  const visitorIp = request.headers.get("cf-connecting-ip");

  if (visitorIp) {
    headers.set("x-client-ip", visitorIp);
  }

  if (options.accessToken) {
    headers.set("authorization", `Bearer ${options.accessToken}`);
  }

  if (options.refreshToken) {
    headers.set("cookie", `${REFRESH_COOKIE}=${options.refreshToken}`);
  }

  const init = { method: options.method ?? "GET", headers, body: options.body };

  if (process.env.NODE_ENV === "production" && env.API) {
    return env.API.fetch(`https://api.internal${path}`, init);
  }

  return fetch(`${env.API_URL ?? LOCAL_API}${path}`, { ...init, cache: "no-store" });
};

const readJson = (text: string): Payload | null => {
  try {
    return JSON.parse(text) as Payload;
  } catch {
    return null;
  }
};

const readTokens = (payload: Payload | null): Tokens | null => {
  const data = payload?.data;
  return data?.accessToken && data.refreshToken && data.refreshTokenTtlSeconds ? (data as Tokens) : null;
};

const withoutTokens = (payload: Payload) => {
  const data = { ...payload.data };
  delete data.accessToken;
  delete data.refreshToken;
  delete data.refreshTokenTtlSeconds;
  return { ...payload, data };
};

const setTokens = (request: NextRequest, response: NextResponse, tokens: Tokens) => {
  const cookie = { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" } as const;
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, cookie);
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...cookie, maxAge: tokens.refreshTokenTtlSeconds });
};

const clearTokens = (response: NextResponse) => {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
};

const toResponse = (body: string, status: number) =>
  new NextResponse(body, { status, headers: { "content-type": "application/json" } });

const apiDown = (error: unknown) => {
  console.error("API unreachable", error);
  return toResponse(
    JSON.stringify({ success: false, error: { message: "The school is closed for a moment. Try again shortly.", details: null } }),
    502,
  );
};

/** Sign in, sign up, guest and sign out: anything that hands out or ends a session. */
export const proxyAuthMutation = async (request: NextRequest, path: string) => {
  try {
    const reply = await callApi(request, path, {
      method: "POST",
      body: await request.text(),
      refreshToken: request.cookies.get(REFRESH_COOKIE)?.value,
    });
    const text = await reply.text();
    const payload = readJson(text);
    const tokens = readTokens(payload);
    const response = toResponse(payload?.data ? JSON.stringify(withoutTokens(payload)) : text, reply.status);

    if (tokens) {
      setTokens(request, response, tokens);
    } else if (path === "/auth/logout") {
      clearTokens(response);
    }

    return response;
  } catch (error) {
    return apiDown(error);
  }
};

/** Everything else. An expired access token is refreshed once, without the page noticing. */
export const proxyToBackend = async (request: NextRequest, path: string) => {
  try {
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    const options = {
      method: request.method,
      body: request.method === "GET" ? undefined : await request.text(),
    };
    let reply = await callApi(request, path, { ...options, accessToken: request.cookies.get(ACCESS_COOKIE)?.value });
    let tokens: Tokens | null = null;
    let signedOut = false;

    if (reply.status === 401 && refreshToken) {
      const refresh = await callApi(request, "/auth/refresh", { method: "POST", refreshToken });
      tokens = readTokens(readJson(await refresh.text()));
      signedOut = refresh.status === 401;

      if (tokens) {
        reply = await callApi(request, path, { ...options, accessToken: tokens.accessToken });
      }
    }

    const response = toResponse(await reply.text(), reply.status);

    if (tokens) {
      setTokens(request, response, tokens);
    } else if (signedOut) {
      clearTokens(response);
    }

    return response;
  } catch (error) {
    return apiDown(error);
  }
};
