export class IdempotencyService {
  private readonly seen: Map<string, Date> = new Map();
  private readonly ttlSeconds = 24 * 60 * 60; // 24 hours

  claim(packetHash: string) {

    //implement redis + SETNX later..
    const now = new Date();
    const prev = this.seen.get(packetHash);

    if (prev === undefined) {
      this.seen.set(packetHash, now);
    }

    return prev === undefined;

  }
  
  evictExpired(): void {
    const cutoff = new Date(Date.now() - this.ttlSeconds * 1000);

    for (const [packetHash, seenAt] of this.seen.entries()) {
      if (seenAt < cutoff) {
        this.seen.delete(packetHash);
      }
    }
  }
}
