// SPDX-License-Identifier: MIT

import { handleAgentMessage } from './agent-bridge';
import type { ExcatDispatcher } from './dispatcher';

export interface ExcatWindowRpcBridge {
  readonly invoke: (rawJsonOrPayload: string | Record<string, unknown>) => unknown;
}

export function attachExcatRuntimeBridge(dispatcher: ExcatDispatcher): () => void {
  if (typeof window === 'undefined') return () => {};

  const bridge: ExcatWindowRpcBridge = {
    invoke: (raw) => {
      const payload = typeof raw === 'string' ? raw : JSON.stringify(raw);
      return handleAgentMessage(dispatcher, payload);
    },
  };

  const win = window as unknown as { __EXCAT_RPC__?: ExcatWindowRpcBridge };
  win.__EXCAT_RPC__ = bridge;

  const onMessage = (ev: MessageEvent) => {
    if (ev.origin !== window.location.origin) return;
    const data = ev.data as { readonly channel?: string; readonly payload?: unknown; readonly callId?: string } | null;
    if (!data || data.channel !== 'excat:rpc' || !data.payload) return;
    const reply = handleAgentMessage(dispatcher, JSON.stringify(data.payload));
    window.postMessage({ channel: 'excat:rpc:reply', callId: data.callId, reply }, window.location.origin);
  };

  window.addEventListener('message', onMessage);
  return () => {
    window.removeEventListener('message', onMessage);
    if (win.__EXCAT_RPC__ === bridge) delete win.__EXCAT_RPC__;
  };
}
