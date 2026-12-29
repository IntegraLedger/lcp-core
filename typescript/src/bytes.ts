import { refusal } from "./refusal.js";

/** Throws unless the value is bytes. */
export function requireBytes(value: unknown, what: string): asserts value is Uint8Array {
  // By what it is and not by its class: bytes of another realm, such as an iframe, have a class of their own.
  if (!ArrayBuffer.isView(value) || (value as Partial<Uint8Array>)[Symbol.toStringTag] !== "Uint8Array") {
    throw refusal("wrong-type", `${what}: another value is given`);
  }
  // Bytes hold nothing any more once their memory was handed to another holder, or was made smaller than the place where
  // they stand in it. Their length is then 0, as that of no bytes is: what tells them is that the language's own
  // methods refuse them.
  try {
    Uint8Array.prototype.at.call(value, 0);
  } catch {
    throw refusal("wrong-type", `${what}: the bytes that are given hold nothing any more`);
  }
}
