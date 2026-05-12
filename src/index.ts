#!/usr/bin/env node
/**
 * @jisuapi/mcp - Model Context Protocol server for jisuapi.com Agent Gateway.
 *
 * Registers three MCP tools:
 *   - jisuapi_search       discover tools by query/category
 *   - jisuapi_execute      invoke a specific tool by tool_id (no auto-retry)
 *   - jisuapi_get_tool     fetch a single tool's metadata
 *
 * Transport: stdio (the standard MCP transport for desktop clients like
 * Cursor and Claude Desktop).
 *
 * Config:
 *   JISUAPI_KEY        required - your jisuapi APPKEY
 *   JISUAPI_BASE_URL   optional - defaults to https://api.jisuapi.com
 *   JISUAPI_TIMEOUT_MS optional - per-request timeout, default 20000
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { loadEnv } from './env.js';
import { JisuapiClient } from './client.js';
import { searchToolDefinition, runSearch } from './tools/search.js';
import { executeToolDefinition, runExecute } from './tools/execute.js';
import { getToolDefinition, runGetTool } from './tools/getTool.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const client = new JisuapiClient(env);

  const server = new Server(
    {
      name: '@jisuapi/mcp',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [searchToolDefinition, executeToolDefinition, getToolDefinition],
  }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params.name;
    // MCP SDK 把 arguments 标成 Record<string, unknown>，进入具体 tool 前要先过 unknown
    // 才能转到带必填字段的类型上（TS 严格转换规则）。运行时的实际校验由网关侧的
    // agent_validate_params（JSON Schema）兜底，本地这层只做形状收窄。
    const args = (req.params.arguments ?? {}) as unknown;

    switch (name) {
      case 'jisuapi_search':
        return runSearch(client, args as Parameters<typeof runSearch>[1]);
      case 'jisuapi_execute':
        return runExecute(client, args as Parameters<typeof runExecute>[1]);
      case 'jisuapi_get_tool':
        return runGetTool(client, args as Parameters<typeof runGetTool>[1]);
      default:
        return {
          isError: true,
          content: [{ type: 'text' as const, text: `Unknown tool: ${name}` }],
        };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  // stderr is reserved by MCP stdio transport but bare errors before connect
  // are fine; the launcher will surface the failure to the user.
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
