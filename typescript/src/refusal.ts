/** The words by which this package refuses. What each means is in `refusals.json`, which the package ships. */
export type RefusalWord =
  | "wrong-type"
  | "wrong-length"
  | "bad-form"
  | "not-json"
  | "byte-order-mark"
  | "duplicate-member"
  | "lone-surrogate"
  | "noncharacter"
  | "inexact-number"
  | "negative-zero"
  | "no-json-form";

const MOST_SHOWN = 40;

/** The error that is thrown where an input is refused. Its `code` is the word; its message explains it and is not fixed. */
export function refusal(word: RefusalWord, message: string): Error & { code: RefusalWord } {
  return Object.assign(new Error(message), { code: word });
}

/** What a message shows of an input: no more than its first 40 characters. */
export function shown(text: string): string {
  return text.length <= MOST_SHOWN ? text : `${text.slice(0, MOST_SHOWN)}…`;
}
