/**
 * Typed API client (owned by lead). All calls go to same-origin /api routes
 * served by the Devvit Hono server.
 */
import type {
  ApiError,
  ApiErrorCode,
  AttemptRequest,
  AttemptResponse,
  BootstrapResponse,
  ChallengeResponse,
  CreateChallengeRequest,
  DraftResponse,
  DraftsResponse,
  FeedResponse,
  FeedSort,
  LeaderboardMetric,
  LeaderboardResponse,
  LeaderboardScope,
  ModerateRequest,
  PublishPostResponse,
  SaveDraftRequest,
} from '../../shared/api.ts';

export class ApiRequestError extends Error {
  readonly code: ApiErrorCode | 'network';
  readonly status: number;
  readonly details: string[];
  constructor(code: ApiErrorCode | 'network', status: number, message: string, details: string[] = []) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function isApiError(v: unknown): v is ApiError {
  if (typeof v !== 'object' || v === null || !('error' in v)) return false;
  const e = v.error;
  return typeof e === 'object' && e !== null && 'message' in e && 'code' in e;
}

async function request<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    const init: RequestInit = { method, headers: { Accept: 'application/json' } };
    if (body !== undefined) {
      init.headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }
    res = await fetch(path, init);
  } catch {
    throw new ApiRequestError('network', 0, 'Could not reach the Rube Relay server. Check your connection.');
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (isApiError(data)) {
      throw new ApiRequestError(data.error.code, res.status, data.error.message, data.error.details ?? []);
    }
    throw new ApiRequestError('server_error', res.status, `Server error (${res.status}).`);
  }
  // The server is the trusted counterpart that implements the shared contract.
  return data as T;
}

const enc = encodeURIComponent;

export const api = {
  bootstrap: () => request<BootstrapResponse>('GET', '/api/bootstrap'),
  feed: (sort: FeedSort, cursor = 0) =>
    request<FeedResponse>('GET', `/api/challenges?sort=${enc(sort)}&cursor=${cursor}`),
  challenge: (id: string) => request<ChallengeResponse>('GET', `/api/challenges/${enc(id)}`),
  createChallenge: (body: CreateChallengeRequest) => request<ChallengeResponse>('POST', '/api/challenges', body),
  publishPost: (id: string) => request<PublishPostResponse>('POST', `/api/challenges/${enc(id)}/post`, {}),
  submitAttempt: (id: string, body: AttemptRequest) =>
    request<AttemptResponse>('POST', `/api/challenges/${enc(id)}/attempts`, body),
  moderate: (id: string, body: ModerateRequest) =>
    request<ChallengeResponse>('POST', `/api/challenges/${enc(id)}/moderate`, body),
  leaderboard: (scope: LeaderboardScope, metric: LeaderboardMetric, challengeId?: string) =>
    request<LeaderboardResponse>(
      'GET',
      `/api/leaderboard?scope=${enc(scope)}&metric=${enc(metric)}${challengeId ? `&challengeId=${enc(challengeId)}` : ''}`
    ),
  drafts: () => request<DraftsResponse>('GET', '/api/drafts'),
  saveDraft: (body: SaveDraftRequest) => request<DraftResponse>('POST', '/api/drafts', body),
  deleteDraft: (id: string) => request<DraftsResponse>('DELETE', `/api/drafts/${enc(id)}`),
};

export type Api = typeof api;
