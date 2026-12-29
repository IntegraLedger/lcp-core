// Base64 as RFC 4648 gives it. The language's own, `Uint8Array.prototype.toBase64` and `Uint8Array.fromBase64`, is not in
// every runtime that this package asks for: Node.js has it from version 25.
import { requireBytes } from "./bytes.js";
import { refusal } from "./refusal.js";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

const EQUALS = 0x3d;

interface Form {
  name: string;
  digits: string;
  padded: boolean;
}
const STANDARD: Form = { name: "standard base64", digits: `${LETTERS}+/`, padded: true };
const URL_SAFE: Form = { name: "URL-safe base64", digits: `${LETTERS}-_`, padded: false };

function encode(bytes: Uint8Array, { name, digits, padded }: Form): string {
  requireBytes(bytes, `${name} is written from bytes`);
  const written = Math.ceil((bytes.length * 4) / 3);
  const codes = new Uint8Array(4 * Math.ceil(bytes.length / 3)).fill(EQUALS);
  for (let at = 0, to = 0; at < bytes.length; at += 3, to += 4) {
    const [a = 0, b = 0, c = 0] = [bytes[at], bytes[at + 1], bytes[at + 2]];
    const group = (a << 16) | (b << 8) | c;
    for (let i = 0; i < 4 && to + i < written; i++) {
      codes[to + i] = digits.charCodeAt((group >> (18 - 6 * i)) & 0x3f);
    }
  }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(padded ? codes : codes.subarray(0, written));
}

// Bytes have one text in each form, the one that writing them gives. So any text is read loosely, and refused where it is not
// the text that its bytes are written as.
function decode(text: string, form: Form): Uint8Array<ArrayBuffer> {
  if (typeof text !== "string") {
    throw refusal("wrong-type", `${form.name} is read from a string`);
  }
  const end = text.length - (/={1,2}$/.exec(text)?.[0].length ?? 0);
  const bytes = new Uint8Array(Math.floor((end * 3) / 4));
  let [at, held, bits] = [0, 0, 0];
  for (let i = 0; i < end; i++) {
    held = ((held & 0x3f) << 6) | (form.digits.indexOf(text.charAt(i)) & 0x3f);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[at++] = held >> bits;
    }
  }
  if (encode(bytes, form) !== text) {
    throw refusal("bad-form", `not ${form.name} in its canonical form`);
  }
  return bytes;
}

/** Standard base64 (RFC 4648 section 4), with padding. */
export function encodeBase64(bytes: Uint8Array): string {
  return encode(bytes, STANDARD);
}

/** Bytes from standard base64 with padding. Any other spelling of the same bytes is refused. */
export function decodeBase64(text: string): Uint8Array<ArrayBuffer> {
  return decode(text, STANDARD);
}

/** URL-safe base64 (RFC 4648 section 5), without padding. */
export function encodeBase64Url(bytes: Uint8Array): string {
  return encode(bytes, URL_SAFE);
}

/** Bytes from URL-safe base64 without padding. Any other spelling of the same bytes is refused. */
export function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> {
  return decode(text, URL_SAFE);
}
