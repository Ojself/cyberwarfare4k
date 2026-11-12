export type LocalRow = {
  id: string;
  name: string;
  rankName: string;
  online: boolean;
  graceUntil: string | null;
  shielded: boolean;
  title: string | null;
};

export type LocalsEvent =
  | { type: "grace"; payload: { characterId: string; graceUntil: string | null } }
  | { type: "online"; payload: { characterId: string } }
  | { type: "death"; payload: { characterId: string } };

export function localsReducer(rows: LocalRow[], ev: LocalsEvent): LocalRow[] {
  const id = ev.payload.characterId;
  if (!rows.some((r) => r.id === id)) return rows;
  switch (ev.type) {
    case "grace":
      return rows.map((r) => (r.id === id ? { ...r, graceUntil: ev.payload.graceUntil } : r));
    case "online":
      return rows.map((r) => (r.id === id ? { ...r, online: true } : r));
    case "death":
      return rows.filter((r) => r.id !== id);
  }
}

// expired graces are dropped so the client never has to compare against its own clock on first render
export const toLocalRows = (rows: Array<Omit<LocalRow, "graceUntil"> & { graceUntil: Date | null }>, now: Date): LocalRow[] =>
  rows.map((r) => ({ ...r, graceUntil: r.graceUntil && r.graceUntil > now ? r.graceUntil.toISOString() : null }));
