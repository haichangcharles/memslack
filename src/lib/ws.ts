import type { ClientEvent, ID, ServerEvent } from '../types';

type Listener = (evt: ServerEvent) => void;

let socket: WebSocket | null = null;
let listener: Listener | null = null;
let helloUserId: ID | null = null;
let reconnectTimer: number | null = null;

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  socket = new WebSocket(`${proto}://${location.host}/ws`);
  socket.onopen = () => {
    if (helloUserId) send({ type: 'hello', userId: helloUserId });
  };
  socket.onmessage = (e) => {
    try {
      const evt = JSON.parse(e.data) as ServerEvent;
      listener?.(evt);
    } catch {
      /* ignore malformed frames */
    }
  };
  socket.onclose = () => {
    socket = null;
    if (reconnectTimer == null) {
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, 1500);
    }
  };
}

export function startRealtime(userId: ID, onEvent: Listener) {
  helloUserId = userId;
  listener = onEvent;
  if (!socket) connect();
  else if (socket.readyState === WebSocket.OPEN) send({ type: 'hello', userId });
}

export function send(evt: ClientEvent) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(evt));
}

let lastTypingSent = 0;
export function sendTyping(channelId: ID, threadRootId: ID | null, userId: ID) {
  const now = Date.now();
  if (now - lastTypingSent < 2000) return;
  lastTypingSent = now;
  send({ type: 'typing', channelId, threadRootId, userId });
}
