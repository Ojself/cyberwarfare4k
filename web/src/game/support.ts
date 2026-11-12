import { config } from "./config";

export type SupportInput = {
  bitcoins: number;
  firewall: number;
  maxFirewall: number;
  bodyguardsBought: number;
  statResetPrice: number;
};

const fullBase = (bitcoins: number) =>
  Math.max(config.REPAIR_BASE_FULL, config.REPAIR_WEALTH_RATE * bitcoins);

export const PARTIAL_REPAIR_FRACTION = 0.2;

export function supportQuote(c: SupportInput) {
  const missing = Math.max(0, c.maxFirewall - c.firewall);
  const full = fullBase(c.bitcoins);
  return {
    partialRepair: Math.floor(full * PARTIAL_REPAIR_FRACTION),
    fullRepair: Math.floor((full * missing) / c.maxFirewall),
    bodyguard: Math.floor(
      Math.max(config.BODYGUARD_BASE, config.BODYGUARD_WEALTH_RATE * c.bitcoins) *
        config.BODYGUARD_GROWTH ** c.bodyguardsBought,
    ),
    statReset: c.statResetPrice,
  };
}
