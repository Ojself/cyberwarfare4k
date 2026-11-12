import type { Rng } from "./rng";

export function seq(...values: number[]): Rng {
  let i = 0;
  return () => {
    if (i >= values.length) throw new Error("seq exhausted");
    return values[i++];
  };
}
