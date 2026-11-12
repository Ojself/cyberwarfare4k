export const RANKS = [
  { name: "Script kiddie", expToNext: 10000 },
  { name: "Family IT-Support", expToNext: 25000 },
  { name: "Blog Writer", expToNext: 62500 },
  { name: "HTML 'programmer'", expToNext: 156000 },
  { name: "Jr. Web Dev", expToNext: 520000 },
  { name: "Sr. Web Dev", expToNext: 1815000 },
  { name: "System Dev", expToNext: 3837500 },
  { name: "Cyber Security Dev", expToNext: 6993314 },
  { name: "Basement Dweller", expToNext: 18231337 },
  { name: "Anonymous", expToNext: 9999999999999 },
] as const;

const MAX_RANK = RANKS.length - 1;

export const rankName = (rank: number): string => RANKS[Math.min(rank, MAX_RANK)].name;

export function applyExp(
  c: { rank: number; exp: number; statPoints: number; battery: number },
  gained: number,
) {
  let { rank, statPoints, battery } = c;
  const exp = c.exp + gained;
  let levelsGained = 0;
  while (rank < MAX_RANK && exp >= RANKS[rank].expToNext) {
    rank++;
    levelsGained++;
    statPoints += 5;
    battery += rank * 10;
  }
  return { rank, exp, statPoints, battery, levelsGained };
}
