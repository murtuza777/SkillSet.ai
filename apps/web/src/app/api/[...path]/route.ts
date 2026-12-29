import type { NextRequest } from "next/server";

import { proxyToBackend } from "@/lib/server/backend-proxy";

export const dynamic = "force-dynamic";

export const GET = async (request: NextRequest, context: { params: Promise<{ path: string[] }> }) => {
  const { path } = await context.params;
  return proxyToBackend(request, `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`);
};

export const POST = GET;
