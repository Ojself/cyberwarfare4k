import { config } from "./config";

const REGEN_MS = 3_600_000 / config.HONOUR_REGEN_PER_HOUR;

function ticks(updatedAt: Date, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - updatedAt.getTime()) / REGEN_MS));
}

export function currentHonour(stored: number, updatedAt: Date, now: Date): number {
  if (stored >= config.HONOUR_MAX) return stored;
  return Math.min(config.HONOUR_MAX, stored + ticks(updatedAt, now));
}

export function honourAnchor(stored: number, updatedAt: Date, now: Date): Date {
  if (currentHonour(stored, updatedAt, now) >= config.HONOUR_MAX) return now;
  return new Date(updatedAt.getTime() + ticks(updatedAt, now) * REGEN_MS);
}

export function bullyTitle(honour: number): string | null {
  return honour < config.BULLY_TITLE_BELOW ? "Playground Bully" : null;
}
