const RESERVED = ["npc", "admin", "unconfirmed"];

export function validateName(raw: string): { ok: true; name: string } | { ok: false; message: string } {
  const name = raw.trim();
  if (!/^[A-Za-z0-9_-]{3,16}$/.test(name)) {
    return { ok: false, message: "Name must be 3-16 characters: letters, numbers, _ or -" };
  }
  const lower = name.toLowerCase();
  if (RESERVED.some((r) => lower.startsWith(r))) return { ok: false, message: `${name} is not allowed` };
  return { ok: true, name };
}
