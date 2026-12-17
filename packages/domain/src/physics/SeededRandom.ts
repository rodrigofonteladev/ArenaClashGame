export interface IRandomGenerator {
  /** Returns deterministic float in [0, 1) */
  nextFloat(): number;
  /** Returns deterministic integer in [minInclusive, maxExclusive) */
  nextInt(minInclusive: number, maxExclusive: number): number;
}

/**
 * Mulberry32 deterministic PRNG so Server Authority and Client Prediction
 * compute identical weapon spawns and shotgun pellet spreads from a shared seed.
 */
export class SeededRandomGenerator implements IRandomGenerator {
  private state: number;

  constructor(seed = 0xca40c1a5) {
    this.state = seed >>> 0;
  }

  nextFloat(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(minInclusive: number, maxExclusive: number): number {
    if (maxExclusive <= minInclusive) {
      return minInclusive;
    }
    return minInclusive + Math.floor(this.nextFloat() * (maxExclusive - minInclusive));
  }
}
