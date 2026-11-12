import { config } from "./config";

function ticks(updatedAt: Date, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - updatedAt.getTime()) / config.BATTERY_REGEN_MS));
}

export function currentBattery(stored: number, updatedAt: Date, now: Date): number {
  if (stored >= config.BATTERY_MAX) return stored;
  return Math.min(config.BATTERY_MAX, stored + ticks(updatedAt, now));
}

export function batteryAnchor(stored: number, updatedAt: Date, now: Date): Date {
  if (currentBattery(stored, updatedAt, now) >= config.BATTERY_MAX) return now;
  return new Date(updatedAt.getTime() + ticks(updatedAt, now) * config.BATTERY_REGEN_MS);
}
