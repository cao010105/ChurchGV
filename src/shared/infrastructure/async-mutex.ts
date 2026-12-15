/**
 * Lightweight per-key async mutex to serialize write operations on the same
 * Google Sheet tab within a Node.js process, preventing row-index race conditions.
 */
export class KeyedAsyncMutex {
  private readonly queues = new Map<string, Promise<unknown>>();

  async runExclusive<T>(key: string, task: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(key) ?? Promise.resolve();
    let release!: () => void;
    const currentLock = new Promise<void>((resolve) => {
      release = resolve;
    });

    const chain = previous.then(() => currentLock);
    this.queues.set(key, chain);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (this.queues.get(key) === chain) {
        this.queues.delete(key);
      }
    }
  }
}

