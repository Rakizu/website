// SPDX-License-Identifier: MIT

import type { ExcatDispatcher } from './dispatcher';
import { handleJsonRpc, type JsonRpcResponse } from './json-rpc';

export interface AgentToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
}

export const EXCAT_AGENT_TOOLS: readonly AgentToolDescriptor[] = [
  {
    name: 'version',
    description: 'Return EXCat engine version and supported automation capabilities',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'timeline.read',
    description: 'Read active sequence lanes and clips ordered by timeline start',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'project.get',
    description: 'Read the full immutable EXCat document state',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'project.serialize',
    description: 'Serialize the active EXCat document as canonical project JSON',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'edit.apply',
    description: 'Apply one EXCatCommand or an atomic array of EXCatCommands',
    inputSchema: {
      type: 'object',
      properties: {
        command: { type: 'object', description: 'Single EXCat command with op field' },
        commands: { type: 'array', description: 'Atomic command batch' },
      },
    },
  },
  {
    name: 'edit.undo',
    description: 'Undo the last timeline or property edit step',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'edit.redo',
    description: 'Redo a previously undone edit step',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

export function handleAgentMessage(
  dispatcher: ExcatDispatcher,
  raw: unknown
): JsonRpcResponse | readonly JsonRpcResponse[] | undefined {
  let msg = raw;
  if (typeof raw === 'string') {
    try {
      msg = JSON.parse(raw);
    } catch {
      return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } };
    }
  }

  if (msg && typeof msg === 'object' && !Array.isArray(msg)) {
    const req = msg as { readonly id?: string | number | null; readonly method?: string; readonly params?: unknown };
    const id = req.id ?? null;

    if (req.method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: EXCAT_AGENT_TOOLS } };
    }

    if (req.method === 'tools/call') {
      const params = req.params as { readonly name?: string; readonly arguments?: unknown } | undefined;
      if (!params || typeof params.name !== 'string') {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'tools/call requires params.name' } };
      }
      if (!EXCAT_AGENT_TOOLS.some((t) => t.name === params.name)) {
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${params.name}` } };
      }
      return handleJsonRpc(dispatcher, {
        jsonrpc: '2.0',
        id,
        method: params.name,
        params: params.arguments ?? {},
      });
    }
  }
  return handleJsonRpc(dispatcher, msg);
}
