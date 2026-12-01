/** Small in-memory TTL cache (Stealf's production backend uses Redis for the same keys). */
export class TtlCache<T> {
  private readonly store = new Map<string, { value: T; until: number }>();
  constructor(private readonly now: () => number = Date.now) {}

  get(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.until <= this.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    this.store.set(key, { value, until: this.now() + ttlMs });
    if (this.store.size > 5_000) this.store.delete(this.store.keys().next().value as string);
  }
}
