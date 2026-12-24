import { refused } from "./refusal.js";

function encode(bytes: Uint8Array, form: "base64" | "base64url"): string {
  if (!(bytes instanceof Uint8Array)) {
    throw refused("wrong-type", "base64 encodes bytes");
  }
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString(form);
}

function decode(text: string, form: "base64" | "base64url", name: string): Uint8Array<ArrayBuffer> {
  if (typeof text !== "string") {
    throw refused("wrong-type", `${name} decodes a string`);
  }
  const bytes = Buffer.from(text, form);
  if (bytes.toString(form) !== text) {
    throw refused("bad-form", `not ${name} in its canonical form`);
  }
  return new Uint8Array(bytes);
}

/** Standard base64 (RFC 4648 section 4), with padding. */
export function encodeBase64(bytes: Uint8Array): string {
  return encode(bytes, "base64");
}

/** Bytes from standard base64 with padding. Any other spelling of the same bytes is refused. */
export function decodeBase64(text: string): Uint8Array<ArrayBuffer> {
  return decode(text, "base64", "standard base64");
}

/** URL-safe base64 (RFC 4648 section 5), without padding. */
export function encodeBase64Url(bytes: Uint8Array): string {
  return encode(bytes, "base64url");
}

/** Bytes from URL-safe base64 without padding. Any other spelling of the same bytes is refused. */
export function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> {
  return decode(text, "base64url", "URL-safe base64");
}
