/**
 * MCP tool: jisuapi_execute
 *
 * Wraps POST /agent/execute.  Specification §5.3, §14.3.
 *
 * Field mapping:
 *   MCP `params` field -> Gateway body `params` (NOT `parameters`).
 *
 * Retry policy:
 *   MUST NOT retry on its own; callers that want safe retry should pass
 *   `idempotency_key` and the gateway will dedupe.
 */

import { GatewayError, type JisuapiClient } from '../client.js';

export const executeToolDefinition = {
  name: 'jisuapi_execute',
  description:
    'Invoke a specific jisuapi tool by tool_id with structured parameters. ' +
    'Pass `idempotency_key` if you might retry; the gateway will not double-charge for repeats. ' +
    'This MCP server NEVER auto-retries on failure.',
  inputSchema: {
    type: 'object',
    required: ['tool_id'],
    properties: {
      tool_id: {
        type: 'string',
        description: 'Tool identifier returned by jisuapi_search (e.g. "shouji_query").',
      },
      params: {
        type: 'object',
        description: 'Business parameters for the tool; shape is described in the tool metadata.',
        additionalProperties: true,
      },
      search_id: {
        type: 'string',
        description: 'Optional: link this execution back to a prior jisuapi_search request.',
      },
      idempotency_key: {
        type: 'string',
        description:
          'Optional client-generated idempotency key (e.g. a UUID). The gateway will replay the first response for repeated submissions within 24h.',
      },
    },
    additionalProperties: false,
  },
} as const;

interface ExecuteArgs {
  tool_id: string;
  params?: Record<string, unknown>;
  search_id?: string;
  idempotency_key?: string;
}

export async function runExecute(client: JisuapiClient, args: ExecuteArgs) {
  try {
    const resp = await client.execute({
      tool_id: args.tool_id,
      params: args.params,
      search_id: args.search_id,
      idempotency_key: args.idempotency_key,
    });

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            {
              data: resp.data,
              meta: resp.meta,
              request_id: resp.request_id,
            },
            null,
            2
          ),
        },
      ],
    };
  } catch (err) {
    if (err instanceof GatewayError) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(
              {
                status: err.status,
                msg: err.msg,
                error_msg: err.errorMsg,
                request_id: err.requestId,
                http_status: err.httpStatus,
              },
              null,
              2
            ),
          },
        ],
      };
    }
    throw err;
  }
}
