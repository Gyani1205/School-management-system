import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { TOOLS } from './tools.js';

/** Built per request around an API client that already carries the caller's token. */
export function createMcpServer(api) {
  const server = new McpServer({ name: 'school-register', version: '1.0.0' });
  for (const { name, path, description, inputSchema } of TOOLS) {
    server.registerTool(name, { description, inputSchema, annotations: { readOnlyHint: true } }, async (args) => ({
      content: [{ type: 'text', text: JSON.stringify(await api.get(path, args)) }],
    }));
  }
  return server;
}
