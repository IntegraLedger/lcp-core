import { requireBytes } from "./bytes.js";
import { refusal } from "./refusal.js";
import { sha256 } from "./sha256.js";

export const HASH_LENGTH = 32;

/** Throws unless the value is exactly 32 bytes. */
export function requireHash(h: unknown): asserts h is Uint8Array {
  requireBytes(h, "a hash is bytes");
  if (h.length !== HASH_LENGTH) {
    throw refusal("wrong-length", `a hash is ${HASH_LENGTH} bytes; got ${h.length} bytes`);
  }
}

/** H: the SHA-256 digest of exactly the given bytes, those of a file in any format. */
export function hashAtr(atr: Uint8Array): Uint8Array<ArrayBuffer> {
  requireBytes(atr, "H is taken over a file's bytes");
  return sha256(atr);
}

/** Whether two hashes are the same H, compared byte for byte. */
export function hashesEqual(a: Uint8Array, b: Uint8Array): boolean {
  requireHash(a);
  requireHash(b);
  return a.every((byte, i) => byte === b[i]);
}
