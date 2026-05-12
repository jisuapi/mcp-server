/**
 * MCP tool: jisuapi_get_tool
 *
 * Convenience helper that surfaces a single tool's metadata.  The gateway's
 * dedicated GET /agent/tool/{id} endpoint is P1 (spec §5.4); this P0 build
 * reuses /agent/search with the tool name as query and filters by exact
 * `tool_id` match in the result list.  When the dedicated endpoint ships,
 * swap the implementation without changing the tool contract.
 */

import type { JisuapiClient } from '../client.js';

export const getToolDefinition = {
  name: 'jisuapi_get_tool',
  description:
    'Look up detailed metadata of a known tool by tool_id (description, unit_price, parameter schema).',
  inputSchema: {
    type: 'object',
    required: ['tool_id'],
    properties: {
      tool_id: {
        type: 'string',
        description: 'Exact tool identifier (e.g. "shouji_query").',
      },
    },
    additionalProperties: false,
  },
} as const;

interface GetToolArgs {
  tool_id: string;
}

interface ToolHit {
  tool_id: string;
  [k: string]: unknown;
}

export async function runGetTool(client: JisuapiClient, args: GetToolArgs) {
  const resp = await client.search({ query: args.tool_id, limit: 20 });
  const tools = ((resp.data as { tools?: ToolHit[] } | undefined)?.tools ?? []) as ToolHit[];
  const hit = tools.find((t) => t.tool_id === args.tool_id);

  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(
          hit
            ? { tool: hit, request_id: resp.request_id }
            : { tool: null, request_id: resp.request_id, hint: 'tool_id not found in current search index' },
          null,
          2
        ),
      },
    ],
  };
}
