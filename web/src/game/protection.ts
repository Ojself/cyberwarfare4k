import { config } from "./config";

export const isShielded = (c: { shieldUntil: Date }, now: Date) => c.shieldUntil > now;

export const isGraced = (c: { graceUntil: Date | null }, now: Date) =>
  c.graceUntil !== null && c.graceUntil > now;

export const isOnline = (lastSeenAt: Date, now: Date) =>
  now.getTime() - lastSeenAt.getTime() < config.ONLINE_WINDOW_MS;

export const xpMultiplier = (c: { xpBoostUntil: Date | null }, now: Date) =>
  c.xpBoostUntil !== null && c.xpBoostUntil > now ? config.LATE_JOIN_XP_MULT : 1;

export function xpBoostUntilFor(seasonStartsAt: Date, createdAt: Date): Date | null {
  if (createdAt.getTime() - seasonStartsAt.getTime() < config.LATE_JOIN_AFTER_MS) return null;
  return new Date(createdAt.getTime() + config.LATE_JOIN_BOOST_MS);
}
