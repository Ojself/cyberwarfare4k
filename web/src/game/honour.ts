import { config } from "./config";

export function currentHonour(stored: number, updatedAt: Date, now: Date): number {
  const hours = Math.max(0, (now.getTime() - updatedAt.getTime()) / 3_600_000);
  return Math.min(config.HONOUR_MAX, Math.floor(stored + hours * config.HONOUR_REGEN_PER_HOUR));
}

export function bullyTitle(honour: number): string | null {
  return honour < config.BULLY_TITLE_BELOW ? "Playground Bully" : null;
}
