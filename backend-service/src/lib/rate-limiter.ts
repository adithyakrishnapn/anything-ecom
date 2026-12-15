import { Redis } from 'ioredis';
import { log } from './logger.ts';

export class RateLimiter {
  private redis: Redis;
  private redisHealthy = false;

  constructor(redisUrl: string) {
    if (!redisUrl) {
      throw new Error('REDIS_URL is required for RateLimiter');
    }
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    this.redis.on('ready', () => {
      this.redisHealthy = true;
    });
    this.redis.on('error', (err: Error) => {
      this.redisHealthy = false;
      log('error', 'Valkey/Redis rate limiter error', { error: err.message });
    });
  }

  async connect(): Promise<void> {
    await this.redis.connect();
    await this.redis.ping();
    this.redisHealthy = true;
  }

  async allow(key: string, rpsLimit: number): Promise<{ allowed: boolean; remaining: number }> {
    if (rpsLimit <= 0) return { allowed: true, remaining: 999999 };

    if (!this.redisHealthy) {
      throw Object.assign(new Error('Rate limiter unavailable: Valkey/Redis is not connected'), {
        statusCode: 503,
        pgrstCode: 'PGRST503',
      });
    }

    const windowKey = `rl:${key}:${Math.floor(Date.now() / 1000)}`;
    const count = await this.redis.incr(windowKey);
    if (count === 1) {
      await this.redis.expire(windowKey, 2);
    }
    return {
      allowed: count <= rpsLimit,
      remaining: Math.max(0, rpsLimit - count),
    };
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}
