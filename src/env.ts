/**
 * Environment configuration for @jisuapi/mcp.
 *
 * The package never bakes any credentials at build time; everything is read
 * from process.env at startup.  See specification §14 - "MCP must not embed
 * user appkey".
 */

export interface JisuapiEnv {
  /** APPKEY granted from jisuapi.com; required */
  apiKey: string;
  /** Gateway base URL; defaults to https://api.jisuapi.com */
  baseUrl: string;
  /** Per-request timeout (ms); default 20000 */
  timeoutMs: number;
}

export function loadEnv(): JisuapiEnv {
  const apiKey = (process.env.JISUAPI_KEY ?? '').trim();
  if (!apiKey) {
    throw new Error(
      'JISUAPI_KEY environment variable is required. Get one at https://www.jisuapi.com and pass it via MCP server config.'
    );
  }
  const baseUrl = (process.env.JISUAPI_BASE_URL ?? 'https://api.jisuapi.com').replace(/\/+$/, '');
  const timeoutMs = Number.parseInt(process.env.JISUAPI_TIMEOUT_MS ?? '20000', 10);

  return {
    apiKey,
    baseUrl,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 20000,
  };
}
