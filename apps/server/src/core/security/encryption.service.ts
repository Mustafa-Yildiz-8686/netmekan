import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AppConfigService } from "../config/app-config.service.js";

interface Envelope {
  v: 1;
  iv: string;
  tag: string;
  data: string;
}

/**
 * AES-256-GCM for secrets at rest (TOTP seeds now; AI keys in Phase 16 use a
 * per-record data key, i.e. full envelope encryption). The master key is
 * 32 bytes from APP_ENCRYPTION_KEY and never leaves the process.
 */
@Injectable()
export class EncryptionService {
  private readonly key: Buffer;

  constructor(config: AppConfigService) {
    this.key = Buffer.from(config.env.APP_ENCRYPTION_KEY, "hex");
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const data = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const envelope: Envelope = {
      v: 1,
      iv: iv.toString("base64url"),
      tag: cipher.getAuthTag().toString("base64url"),
      data: data.toString("base64url"),
    };
    return JSON.stringify(envelope);
  }

  decrypt(payload: string): string {
    const envelope = JSON.parse(payload) as Envelope;
    if (envelope.v !== 1) throw new Error("Unsupported ciphertext version");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(envelope.iv, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(envelope.data, "base64url")),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  }
}
