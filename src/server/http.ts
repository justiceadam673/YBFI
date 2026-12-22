import "server-only";
import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type z } from "zod";
import { col } from "./db";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Context<P> = { params: Promise<P> };
type Handler<P> = (request: NextRequest, params: P) => Promise<unknown>;

/**
 * Wraps a route handler: returns plain values as JSON, turns errors into
 * readable responses, and refuses writes that come from another website.
 */
export function route<P = Record<string, string>>(handler: Handler<P>) {
  return async (request: NextRequest, context: Context<P>) => {
    try {
      if (request.method !== "GET" && request.method !== "HEAD") assertSameOrigin(request);
      const result = await handler(request, await context.params);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status });
      }
      if (error instanceof ZodError) {
        const issue = error.issues[0];
        const field = issue.path.join(".");
        return NextResponse.json({ error: field ? `${field}: ${issue.message}` : issue.message }, { status: 400 });
      }
      console.error(`${request.method} ${request.nextUrl.pathname} failed`, error);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = new URL(origin).host;
  } catch {
    // "null" and malformed origins are refused below.
  }
  if (originHost !== host) throw new HttpError(403, "Request blocked");
}

export async function readBody<T extends z.ZodTypeAny>(request: NextRequest, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "Invalid request");
  }
  return schema.parse(body);
}

export function clientIp(request: NextRequest) {
  return request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

/** Allows `limit` calls per window for one key, counted in MongoDB so it holds across servers. */
export async function rateLimit(name: string, key: string, limit: number, windowSeconds: number) {
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  const id = createHash("sha256").update(`${name}:${key}:${window}`).digest("hex");
  const limits = await col("rate_limits");
  const entry = await limits.findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date((window + 1) * windowSeconds * 1000) } },
    { upsert: true, returnDocument: "after" },
  );
  if ((entry?.count ?? 0) > limit) {
    throw new HttpError(429, "Too many attempts. Please wait a few minutes and try again.");
  }
}
