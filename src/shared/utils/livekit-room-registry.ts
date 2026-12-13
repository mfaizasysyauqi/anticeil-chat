import type { Room } from 'livekit-client';

let activeRoom: Room | null = null;

export const livekitRoomRegistry = {
  set(room: Room | null): void {
    activeRoom = room;
  },
  get(): Room | null {
    return activeRoom;
  },
};
