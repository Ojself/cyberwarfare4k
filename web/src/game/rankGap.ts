import { config } from "./config";

export function gapModifiers(attackerRank: number, targetRank: number) {
  const gap = attackerRank - targetRank;
  let dealtMult = 1;
  let rewardMult = 1;
  let isBullying = false;
  if (gap >= config.BULLY_GAP) {
    isBullying = true;
    rewardMult = Math.max(0.1, 1 - 0.3 * gap);
  } else if (gap < 0) {
    dealtMult = Math.max(0.4, 1 + 0.15 * gap);
    rewardMult = 1 + 0.5 * -gap;
  }
  return { dealtMult, rewardMult, isBullying };
}
