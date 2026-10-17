/** "1 Queen Bed", "2 Single Beds", "2 Beds" — or null when the room has no bed info. */
export function bedsLabel(room: { bedCount: number | null; bedType: string | null }) {
  if (!room.bedCount && !room.bedType) return null
  const n = room.bedCount ?? 1
  return [room.bedCount, room.bedType ? `${room.bedType} Bed${n > 1 ? "s" : ""}` : `Bed${n > 1 ? "s" : ""}`].filter(Boolean).join(" ")
}
