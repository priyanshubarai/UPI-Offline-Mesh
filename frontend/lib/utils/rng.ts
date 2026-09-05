// Minimal xoshiro256** - fast, good quality, seedable
export class RNG {
  private state: Uint32Array;

  constructor(seed?: number | Uint32Array) {
    this.state = new Uint32Array(4);
    if (seed !== undefined) {
      this.seed(seed);
    } else {
      const entropy = new Uint32Array(4);
      crypto.getRandomValues(entropy);
      this.state.set(entropy);
    }
  }

  seed(seed: number | Uint32Array): void {
    if (typeof seed === 'number') {
      let s = seed >>> 0;
      for (let i = 0; i < 4; i++) {
        s = (s + 0x9e3779b9) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), 0x21f0aaad);
        t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
        this.state[i] = (t ^ (t >>> 15)) >>> 0;
      }
    } else {
      this.state.set(seed);
    }
  }

  next(): number {
    const [s0, s1, s2, s3] = this.state;
    const result = (s0 + s3) >>> 0;
    
    const t = s1 << 17;
    this.state[2] = s2 ^ s0 ^ t;
    this.state[3] = s3 ^ s1 ^ (t >>> 15);
    this.state[1] = s0 ^ s2 ^ (t << 15);
    this.state[0] = (s0 << 45) | (s0 >>> 19);
    
    return result;
  }

  nextFloat(): number {
    return (this.next() >>> 0) / 0x100000000;
  }

  nextInt(max: number): number {
    return Math.floor(this.nextFloat() * max);
  }

  nextRange(min: number, max: number): number {
    return min + this.nextInt(max - min + 1);
  }

  shuffle<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

export const rng = new RNG();

export function createSeededRNG(seed: number): RNG {
  return new RNG(seed);
}