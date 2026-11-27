/** Token bucket: `burst` tokens, refilled at `perSec`. take() returns false when over the limit. */
export class TokenBucket {
  private tokens: number;
  private last = Date.now();
  constructor(private burst: number, private perSec: number) { this.tokens = burst; }
  take(now = Date.now()): boolean {
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) / 1000) * this.perSec);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}
