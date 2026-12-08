import { Injectable } from "@nestjs/common";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const MAX_REDIRECTS = 3;
const DEFAULT_MAX_BYTES = 512 * 1024;

function isPrivateAddress(address: string): boolean {
  if (address.includes(":")) {
    const value = address.toLowerCase();
    return (
      value === "::1" ||
      value === "::" ||
      value.startsWith("fc") ||
      value.startsWith("fd") ||
      value.startsWith("fe8") ||
      value.startsWith("fe9") ||
      value.startsWith("fea") ||
      value.startsWith("feb") ||
      value.startsWith("::ffff:127.") ||
      value.startsWith("::ffff:10.") ||
      value.startsWith("::ffff:192.168.")
    );
  }
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) return true;
  const [a, b] = parts as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export interface SafeFetchResult {
  status: number;
  headers: Headers;
  text: string;
  url: string;
}

/**
 * SSRF-safe outbound HTTP for feed URLs, knowledge APIs and user-supplied
 * endpoints. Resolves the hostname first, rejects private/loopback/link-local
 * addresses, follows at most three redirects with the same checks, restricts
 * to http/https on standard ports and caps the response size.
 *
 * DNS rebinding is reduced but not eliminated (the fetch resolves again); a
 * production deployment should pin the resolved IP with a custom dispatcher.
 */
@Injectable()
export class SafeHttpClient {
  async fetch(
    url: string,
    options: {
      timeoutMs?: number;
      headers?: Record<string, string>;
      maxBytes?: number;
      method?: "GET" | "POST";
      body?: string;
    } = {},
  ): Promise<SafeFetchResult> {
    let current = url;
    for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
      const parsed = this.validateUrl(current);
      await this.assertPublicHostname(parsed.hostname);
      const response = await fetch(parsed, {
        redirect: "manual",
        method: options.method ?? "GET",
        ...(options.body ? { body: options.body } : {}),
        headers: {
          "user-agent": "netmekan/1.0 (+https://localhost; contact: owner@netmekan.local)",
          ...options.headers,
        },
        signal: AbortSignal.timeout(options.timeoutMs ?? 8_000),
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) throw new Error("Redirect without Location");
        current = new URL(location, parsed).toString();
        continue;
      }
      const text = await this.readLimited(response, options.maxBytes ?? DEFAULT_MAX_BYTES);
      return { status: response.status, headers: response.headers, text, url: current };
    }
    throw new Error("Too many redirects");
  }

  private validateUrl(value: string): URL {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("Only http/https URLs are allowed");
    }
    if (url.username || url.password) throw new Error("Credentials in URL are not allowed");
    if (url.port && url.port !== "80" && url.port !== "443") {
      throw new Error("Only standard HTTP ports are allowed");
    }
    if (url.hostname === "localhost" || url.hostname.endsWith(".localhost")) {
      throw new Error("Localhost is not allowed");
    }
    return url;
  }

  private async assertPublicHostname(hostname: string): Promise<void> {
    if (isIP(hostname)) {
      if (isPrivateAddress(hostname)) throw new Error("Private address is not allowed");
      return;
    }
    const addresses = await lookup(hostname, { all: true });
    if (addresses.length === 0) throw new Error("Hostname did not resolve");
    if (addresses.some((entry) => isPrivateAddress(entry.address))) {
      throw new Error("Hostname resolves to a private address");
    }
  }

  private async readLimited(response: Response, maxBytes: number): Promise<string> {
    const declared = Number(response.headers.get("content-length") ?? "0");
    if (declared > maxBytes) throw new Error("Response too large");
    if (!response.body) return "";
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Response too large");
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString("utf8");
  }
}
