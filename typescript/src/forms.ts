import { HASH_LENGTH, requireHash } from "./hash.js";
import { refusal, shown } from "./refusal.js";

// Hex is written and read here, and not by the language's own toHex and fromHex, for the reason that base64.ts gives.
const HEX_FORM = /^0x[0-9a-fA-F]{64}$/;
const LCP_NAMESPACE = "lcp";
const SHA256_TYPE = "sha256";

/** The structured form of H: the `legalContext` object. */
export interface LegalContext {
  type: "sha256";
  value: string;
  legalContextUrl: string;
}

/** What `readLegalContext` gives: H and the link to its ATR. */
export interface ReadLegalContext {
  hash: Uint8Array<ArrayBuffer>;
  legalContextUrl: string;
}

/** H as 0x-prefixed lowercase hex, 66 characters. */
export function writeHashHex(h: Uint8Array): string {
  requireHash(h);
  return `0x${Array.from(h, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

/** H from 0x-prefixed hex of 64 digits, in any case. */
export function readHashHex(text: string): Uint8Array<ArrayBuffer> {
  if (typeof text !== "string") {
    throw refusal("wrong-type", "a hash in hex form is a string");
  }
  if (!HEX_FORM.test(text)) {
    throw refusal("bad-form", `not a hash in 0x-prefixed hex form of 66 characters: ${shown(text)}`);
  }
  return Uint8Array.from({ length: HASH_LENGTH }, (_, i) => Number.parseInt(text.slice(2 + 2 * i, 4 + 2 * i), 16));
}

/** H as the string form `lcp:sha256:0x…`. */
export function writeHashLcpString(h: Uint8Array): string {
  return `${LCP_NAMESPACE}:${SHA256_TYPE}:${writeHashHex(h)}`;
}

/**
 * H from the string form `lcp:sha256:0x…`. A reference of any other type is ignored (LCP §8.2): the result is null,
 * because no H is read from it.
 */
export function readHashLcpString(text: string): Uint8Array<ArrayBuffer> | null {
  if (typeof text !== "string") {
    throw refusal("wrong-type", "an lcp string form is a string");
  }
  const first = text.indexOf(":");
  const second = first === -1 ? -1 : text.indexOf(":", first + 1);
  if (second === -1 || text.slice(0, first) !== LCP_NAMESPACE) {
    throw refusal("bad-form", `not an lcp string form: ${shown(text)}`);
  }
  if (text.slice(first + 1, second) !== SHA256_TYPE) {
    return null;
  }
  return readHashHex(text.slice(second + 1));
}

/** H and the link to its ATR as the structured `legalContext` object. */
export function writeLegalContext(h: Uint8Array, legalContextUrl: string): LegalContext {
  if (typeof legalContextUrl !== "string") {
    throw refusal("wrong-type", "legalContextUrl is a string");
  }
  return { type: SHA256_TYPE, value: writeHashHex(h), legalContextUrl };
}

/**
 * H and the link to its ATR from a structured `legalContext` object. Other members are ignored. A reference of a type
 * other than sha256 is ignored (LCP §8.2): the result is null, because no H is read from it.
 */
export function readLegalContext(value: unknown): ReadLegalContext | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw refusal("wrong-type", "a legalContext is an object");
  }
  const { type, value: hex, legalContextUrl } = value as Record<string, unknown>;
  if (typeof type !== "string") {
    throw refusal("wrong-type", "the legalContext type is not a string");
  }
  if (type !== SHA256_TYPE) {
    return null;
  }
  if (typeof hex !== "string") {
    throw refusal("wrong-type", "the legalContext value is not a string");
  }
  if (typeof legalContextUrl !== "string") {
    throw refusal("wrong-type", "the legalContext has no legalContextUrl string");
  }
  return { hash: readHashHex(hex), legalContextUrl };
}

/** H as its raw 32 bytes, a copy of them. */
export function writeHashBytes(h: Uint8Array): Uint8Array<ArrayBuffer> {
  requireHash(h);
  return new Uint8Array(h);
}

/** H from its raw 32 bytes. H is these bytes, so to read them is to write them: every form of H has both names. */
export const readHashBytes: (bytes: Uint8Array) => Uint8Array<ArrayBuffer> = writeHashBytes;
