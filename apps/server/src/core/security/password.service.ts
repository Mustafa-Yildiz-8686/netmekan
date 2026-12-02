import { Injectable } from "@nestjs/common";
import { hash, verify } from "@node-rs/argon2";

/**
 * Argon2id parameters from OWASP's minimum baseline, tuned so hashing is
 * roughly 100–250 ms on the production VPS. Rehash-on-login comes with Phase 2b.
 */
const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    return hash(password, ARGON_OPTIONS);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  }

  /**
   * Always spend the same hashing time for unknown users. Without this, an
   * attacker can distinguish "no such account" from "wrong password" by timing.
   */
  async verifyOrBurn(passwordHash: string | null, password: string): Promise<boolean> {
    if (!passwordHash) {
      await this.hash(password);
      return false;
    }
    return this.verify(passwordHash, password);
  }
}
