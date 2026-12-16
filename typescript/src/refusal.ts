/** The fixed words that name why an input is refused. Each refusal carries one of them as its `code`. */
export type RefusalCode =
  | "wrong-type"
  | "wrong-length"
  | "bad-form"
  | "no-json-form"
  | "not-json"
  | "inexact-number"
  | "byte-order-mark"
  | "duplicate-member";

/** An error whose `code` names the refusal. The message explains it and is not fixed. */
export function refused(code: RefusalCode, message: string, cause?: unknown): Error {
  return Object.assign(new Error(message, cause === undefined ? undefined : { cause }), { code });
}
