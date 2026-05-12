/**
 * Thin HTTPS client for the Agent gateway.
 *
 * Specification mapping (v1.8.1 §5, §14):
 *   POST {base}/agent/search   -> tool discovery
 *   POST {base}/agent/execute  -> tool invocation
 *
 * Important:
 *   - The gateway expects the body field `params`, NOT `parameters`.  §5.3
 *   - MCP MUST NOT auto-retry execute; retries are the caller's responsibility
 *     via the gateway's idempotency_key.  §14.3
 *   - Response is `{ status, msg, data, meta?, request_id, error_msg? }`.  §5.2/§5.3
 */

import type { JisuapiEnv } from './env.js';

export interface SearchRequest {
  query?: string;
  category?: string;
  limit?: number;
}

export interface ExecuteRequest {
  tool_id: string;
  params?: Record<string, unknown>;
  search_id?: string;
  idempotency_key?: string;
}

export interface GatewayResponse<T = unknown> {
  status: number;
  msg: string;
  data?: T;
  meta?: Record<string, unknown>;
  request_id?: string;
  error_msg?: string;
}

export class GatewayError extends Error {
  constructor(
    public readonly status: number,
    public readonly msg: string,
    public readonly errorMsg: string,
    public readonly requestId?: string,
    public readonly httpStatus?: number
  ) {
    super(`[${status} ${msg}] ${errorMsg}${requestId ? ` (request_id=${requestId})` : ''}`);
    this.name = 'GatewayError';
  }
}

export class JisuapiClient {
  constructor(private readonly env: JisuapiEnv) {}

  search(body: SearchRequest): Promise<GatewayResponse> {
    return this.post('/agent/search', body);
  }

  execute(body: ExecuteRequest): Promise<GatewayResponse> {
    return this.post('/agent/execute', body);
  }

  private async post(path: string, body: unknown): Promise<GatewayResponse> {
    const url = `${this.env.baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.env.timeoutMs);

    let httpResp: Response;
    try {
      httpResp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.env.apiKey}`,
          'Content-Type': 'application/json',
          'User-Agent': '@jisuapi/mcp',
        },
        body: JSON.stringify(body ?? {}),
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timer);
      const e = err as { name?: string; message?: string };
      const isAbort = e?.name === 'AbortError';
      throw new GatewayError(
        isAbort ? 111 : 113,
        isAbort ? 'UPSTREAM_TIMEOUT' : 'INTERNAL',
        isAbort ? `Request timed out after ${this.env.timeoutMs}ms` : e?.message ?? 'fetch failed'
      );
    } finally {
      clearTimeout(timer);
    }

    const text = await httpResp.text();
    let parsed: GatewayResponse | undefined;
    try {
      parsed = text ? (JSON.parse(text) as GatewayResponse) : undefined;
    } catch {
      throw new GatewayError(
        113,
        'INTERNAL',
        `Gateway returned non-JSON body (HTTP ${httpResp.status}): ${text.slice(0, 200)}`,
        undefined,
        httpResp.status
      );
    }

    if (!parsed) {
      throw new GatewayError(113, 'INTERNAL', `Empty body (HTTP ${httpResp.status})`, undefined, httpResp.status);
    }

    if (parsed.status !== 0) {
      throw new GatewayError(
        parsed.status,
        parsed.msg ?? 'UNKNOWN',
        parsed.error_msg ?? parsed.msg ?? 'gateway error',
        parsed.request_id,
        httpResp.status
      );
    }

    return parsed;
  }
}
