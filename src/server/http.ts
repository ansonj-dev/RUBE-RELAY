import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiError, ApiErrorCode } from '../shared/api.ts';
import { StoreUnavailableError } from './kv.ts';

export const MAX_BODY_BYTES = 32 * 1024;

export class HttpError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: ApiErrorCode;
  readonly details: string[] | undefined;

  constructor(status: ContentfulStatusCode, code: ApiErrorCode, message: string, details?: string[]) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details?: string[]) => new HttpError(400, 'bad_request', message, details);
export const notFound = (message = 'That challenge could not be found.') => new HttpError(404, 'not_found', message);
export const unauthorized = () => new HttpError(401, 'unauthorized', 'Log in to Reddit to do that.');
export const forbidden = (message: string) => new HttpError(403, 'forbidden', message);
export const rateLimited = (message: string) => new HttpError(429, 'rate_limited', message);
export const unavailable = (message: string) => new HttpError(503, 'unavailable', message);

const STORE_MESSAGE = 'Rube Relay storage is temporarily unavailable. Please try again in a moment.';

export function errorBody(code: ApiErrorCode, message: string, details?: string[]): ApiError {
  const error: ApiError['error'] = { code, message };
  if (details && details.length) error.details = details.slice(0, 20);
  return { error };
}

/** Converts any thrown value into a safe ApiError response (no stacks, keys or ids). */
export function errorResponse(c: Context, err: unknown): Response {
  if (err instanceof HttpError) return c.json(errorBody(err.code, err.message, err.details), err.status);
  if (err instanceof StoreUnavailableError) {
    console.error('[rube-relay] store failure', err.cause);
    return c.json(errorBody('unavailable', STORE_MESSAGE), 503);
  }
  console.error('[rube-relay] unexpected error', err);
  return c.json(errorBody('server_error', 'Something went wrong on our side. Please try again.'), 500);
}

/** Reads a JSON body with a hard size cap. */
export async function readJson(c: Context): Promise<unknown> {
  const declared = Number(c.req.header('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) throw badRequest('Request body is too large.');
  const text = await c.req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw badRequest('Request body is too large.');
  if (!text.trim()) throw badRequest('Request body must be JSON.');
  try {
    return JSON.parse(text);
  } catch {
    throw badRequest('Request body must be valid JSON.');
  }
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
