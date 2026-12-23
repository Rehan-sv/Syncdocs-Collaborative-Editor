import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

/** One shared Socket.IO connection per tab (same origin; Vite proxies it in dev). */
export function getSocket(): Socket {
  if (!socket) socket = io({ transports: ['websocket', 'polling'] });
  return socket;
}
