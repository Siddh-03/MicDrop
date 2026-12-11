import type { Socket } from "socket.io-client";

export interface Ack {
  ok: boolean;
  message?: string;
}

// Emits an event and waits for the server's acknowledgement. Resolves to null
// if none arrives in time (offline, or a server that does not know the event).
export const emitWithAck = <T = Ack>(
  socket: Socket | null,
  event: string,
  payload: unknown,
  timeoutMs = 4000
) =>
  new Promise<T | null>((resolve) => {
    if (!socket || !socket.connected) {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => resolve(null), timeoutMs);
    socket.emit(event, payload, (response: T) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
