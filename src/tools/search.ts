/**
 * MCP tool: jisuapi_search
 *
 * Wraps POST /agent/search.  Specification §5.2.
 */

import type { JisuapiClient } from '../client.js';

export const searchToolDefinition = {
  name: 'jisuapi_search',
  description:
    'Discover jisuapi tools that match a natural-language query or category. ' +
    'Returns a list of tool_ids with score/description/unit_price; pass tool_id to jisuapi_execute to invoke it.',
  inputSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'Natural-language search text (e.g. "查询手机号归属地"). Required if `category` is empty.',
      },
      category: {
        type: 'string',
        description: 'Optional category name to scope the search (matches xxuan_api_class.name).',
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 20,
        default: 5,
        description: 'Maximum number of tools to return; default 5.',
      },
    },
    additionalProperties: false,
  },
} as const;

interface SearchArgs {
  query?: string;
  category?: string;
  limit?: number;
}

export async function runSearch(client: JisuapiClient, args: SearchArgs) {
  const resp = await client.search({
    query: args.query,
    category: args.category,
    limit: args.limit,
  });

  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(
          {
            search_id: (resp.data as { search_id?: string } | undefined)?.search_id,
            tools: (resp.data as { tools?: unknown[] } | undefined)?.tools ?? [],
            request_id: resp.request_id,
            meta: resp.meta,
          },
          null,
          2
        ),
      },
    ],
  };
}
