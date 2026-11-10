export const ROOMS = [
  { id: "boardroom", name: "Boardroom" },
  { id: "room-b", name: "Room B" },
  { id: "room-c", name: "Room C" },
] as const;

export type Room = (typeof ROOMS)[number];
export type RoomId = Room["id"];

export const ROOM_IDS = ROOMS.map((room) => room.id) as [RoomId, ...RoomId[]];

export function isRoomId(value: string): value is RoomId {
  return (ROOM_IDS as readonly string[]).includes(value);
}
