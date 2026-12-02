import { io, type Socket } from 'socket.io-client';
import { config } from '@/config/env';

let socket: Socket | undefined;

export function getSocket(): Socket {
  socket ??= io(config.socketUrl || undefined, { transports: ['websocket', 'polling'] });
  return socket;
}

export type SocketAck<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string } };
