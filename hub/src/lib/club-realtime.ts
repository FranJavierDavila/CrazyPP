import { EventEmitter } from "node:events";
import type {
  ClubActivityEvent,
  ClubMessage,
  PresenceRecord,
} from "./club-types";

export type ClubRealtimeEvent =
  | { type: "message"; clubId: string; payload: ClubMessage }
  | { type: "message_deleted"; clubId: string; payload: { messageId: string } }
  | { type: "activity"; clubId: string; payload: ClubActivityEvent }
  | { type: "presence"; clubId: string; payload: PresenceRecord[] };

const globalBusKey = "__crazyppHubClubRealtimeBus";

function getEmitter(): EventEmitter {
  const g = globalThis as unknown as Record<string, EventEmitter | undefined>;
  if (!g[globalBusKey]) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    g[globalBusKey] = emitter;
  }
  return g[globalBusKey]!;
}

export function emitClubEvent(event: ClubRealtimeEvent): void {
  getEmitter().emit(`club:${event.clubId}`, event);
}

export function subscribeClubEvents(
  clubId: string,
  listener: (event: ClubRealtimeEvent) => void
): () => void {
  const emitter = getEmitter();
  const channel = `club:${clubId}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}
