import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from './server.js';

/** Connects an MCP client to the tool server in-process. The agent sees only call(). */
export async function connectTools(api) {
  const server = createMcpServer(api);
  const client = new Client({ name: 'report-agent', version: '1.0.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);

  const toolCalls = [];
  return {
    toolCalls,
    apiCalls: api.calls,
    async call(name, args = {}) {
      toolCalls.push(name);
      const result = await client.callTool({ name, arguments: args });
      const text = result.content?.[0]?.text ?? '';
      if (result.isError) throw new Error(`Tool ${name} failed: ${text}`);
      return JSON.parse(text);
    },
    close: () => client.close(),
  };
}
