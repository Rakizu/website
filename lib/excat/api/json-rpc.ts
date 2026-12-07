// SPDX-License-Identifier: MIT

import type { ExcatCommand } from '../core/command-types';
import { serializeExcatProject } from '../core/schema';
import type { ExcatDispatcher } from './dispatcher';

export interface JsonRpcResponse {
  readonly jsonrpc: '2.0';
  readonly id: string | number | null;
  readonly result?: unknown;
  readonly error?: { readonly code: number; readonly message: string; readonly data?: unknown };
}

function errRes(id: string | number | null, code: number, message: string, data?: unknown): JsonRpcResponse {
  return data === undefined
    ? { jsonrpc: '2.0', id, error: { code, message } }
    : { jsonrpc: '2.0', id, error: { code, message, data } };
}

function okRes(id: string | number | null, result: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, result };
}

function isRpcObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function dispatchSingle(dispatcher: ExcatDispatcher, item: unknown): JsonRpcResponse | null {
  if (!isRpcObject(item) || item.jsonrpc !== '2.0' || typeof item.method !== 'string') {
    const id = isRpcObject(item) && (typeof item.id === 'string' || typeof item.id === 'number') ? item.id : null;
    return errRes(id, -32600, 'Invalid Request');
  }
  const hasId = 'id' in item;
  const id = typeof item.id === 'string' || typeof item.id === 'number' || item.id === null ? item.id : null;
  const reply = (res: JsonRpcResponse) => (hasId ? res : null);

  if (item.method === 'version') {
    return reply(okRes(id, { name: 'EXCat', apiVersion: 1, capabilities: ['json-rpc', 'batch', 'undo'] }));
  }
  if (item.method === 'timeline.read') {
    return reply(okRes(id, dispatcher.timelineRead()));
  }
  if (item.method === 'project.get') {
    return reply(okRes(id, dispatcher.projectGet()));
  }
  if (item.method === 'project.serialize') {
    return reply(okRes(id, serializeExcatProject(dispatcher.projectGet())));
  }
  if (item.method === 'edit.undo') {
    const doc = dispatcher.undo();
    return reply(okRes(id, { undone: Boolean(doc), canUndo: dispatcher.canUndo, canRedo: dispatcher.canRedo }));
  }
  if (item.method === 'edit.redo') {
    const doc = dispatcher.redo();
    return reply(okRes(id, { redone: Boolean(doc), canUndo: dispatcher.canUndo, canRedo: dispatcher.canRedo }));
  }
  if (item.method === 'edit.apply') {
    const params = item.params;
    if (!isRpcObject(params)) return reply(errRes(id, -32602, 'Invalid params'));
    const hasSingle = 'command' in params && isRpcObject(params.command);
    const hasBatch = 'commands' in params && Array.isArray(params.commands);
    if (!hasSingle && !hasBatch) return reply(errRes(id, -32602, 'Expected command or commands'));

    const res = hasBatch
      ? dispatcher.dispatchBatch(params.commands as ExcatCommand[])
      : dispatcher.dispatch(params.command as ExcatCommand);

    if (!res.ok) {
      return reply(errRes(id, -32001, res.errors.join('; '), { code: res.code, errors: res.errors }));
    }
    return reply(okRes(id, { changes: res.changes, canUndo: dispatcher.canUndo, canRedo: dispatcher.canRedo }));
  }
  return reply(errRes(id, -32601, `Method not found: ${item.method}`));
}

export function handleJsonRpc(
  dispatcher: ExcatDispatcher,
  raw: unknown
): JsonRpcResponse | readonly JsonRpcResponse[] | undefined {
  let payload = raw;
  if (typeof raw === 'string') {
    try {
      payload = JSON.parse(raw);
    } catch {
      return errRes(null, -32700, 'Parse error');
    }
  }
  if (Array.isArray(payload)) {
    if (payload.length === 0) return errRes(null, -32600, 'Invalid Request');
    const out = payload.map((item) => dispatchSingle(dispatcher, item)).filter((r): r is JsonRpcResponse => r !== null);
    return out.length > 0 ? out : undefined;
  }
  return dispatchSingle(dispatcher, payload) ?? undefined;
}
