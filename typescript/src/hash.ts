import { createHash } from "node:crypto";
import { refused } from "./refusal.js";

const HASH_LENGTH = 32;

/** Throws unless the value is exactly 32 bytes. */
export function requireHash(h: Uint8Array): void {
  if (!(h instanceof Uint8Array)) {
    throw refused("wrong-type", `a hash is ${HASH_LENGTH} bytes; got ${typeof h}`);
  }
  if (h.length !== HASH_LENGTH) {
    throw refused("wrong-length", `a hash is ${HASH_LENGTH} bytes; got ${h.length} bytes`);
  }
}

/** The SHA-256 digest of the given bytes. */
export function sha256(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  if (!(bytes instanceof Uint8Array)) {
    throw refused("wrong-type", "SHA-256 is taken over bytes");
  }
  return new Uint8Array(createHash("sha256").update(bytes).digest());
}

/** H: the SHA-256 digest of exactly the given ATR bytes. */
export function hashAtr(atr: Uint8Array): Uint8Array<ArrayBuffer> {
  return sha256(atr);
}

/** Whether two hashes are the same H, compared byte for byte. */
export function hashesEqual(a: Uint8Array, b: Uint8Array): boolean {
  requireHash(a);
  requireHash(b);
  for (let i = 0; i < HASH_LENGTH; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}
