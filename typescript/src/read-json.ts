import { requireBytes } from "./bytes.js";
import { refusal, shown } from "./refusal.js";

const NUMBER = /(-?)(0|[1-9][0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?/y;
const PLAIN = /[^"\\\u0000-\u001f]*/y;
// What a string cannot hold: a surrogate that is not one of a pair, and what Unicode sets aside as no character.
const LONE_SURROGATE = /\p{Surrogate}/u;
const UNFIT = /\p{Surrogate}|\p{Noncharacter_Code_Point}/u;
const HEX4 = /^[0-9a-fA-F]{4}$/;
const ESCAPES: Record<string, string> = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

/** The number that stands at a place in a text, by its sign, its whole part, its fraction and its power of ten. */
function numberAt(text: string, at: number): RegExpExecArray | null {
  NUMBER.lastIndex = at;
  return NUMBER.exec(text);
}

/**
 * The number that a number's digits say: its digits without the noughts at either end, and the power of ten of the
 * last of them. Two writings of one number give the same.
 */
function said(written: string): string {
  const [, sign = "", whole = "", fraction = "", power = "0"] = numberAt(written, 0) ?? [];
  const digits = `${whole}${fraction}`.replace(/^0+/, "");
  // The noughts at the end are counted off one by one: a pattern for them would be tried anew from every nought.
  let kept = digits.length;
  while (digits[kept - 1] === "0") {
    kept--;
  }
  return kept === 0 ? "0" : `${sign}${digits.slice(0, kept)}e${Number(power) - fraction.length + digits.length - kept}`;
}

type Frame = { array: unknown[] } | { object: Record<string, unknown>; name: string };

/** The text that a file's bytes are: UTF-8 and nothing else. A byte-order mark stays in it, to be refused as one. */
function textOf(bytes: Uint8Array): string {
  requireBytes(bytes, "JSON is read from its text or from a file's bytes");
  try {
    // A copy is decoded: a browser's decoder refuses bytes for where they lie, in memory that can change its size.
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(new Uint8Array(bytes));
  } catch (error) {
    // A decoder says that bytes are not UTF-8 by a TypeError, told by its name: a decoder of another realm throws
    // that realm's. Any other error is the runtime's own, as of a text that is longer than it holds, and is no refusal.
    if ((error as Partial<Error> | null)?.name !== "TypeError") {
      throw error;
    }
    throw refusal("not-json", "the bytes are not UTF-8, so they are not JSON text");
  }
}

/**
 * A JSON value (RFC 8259) from its text, or from the bytes of a file that holds it, which are read as UTF-8 and as
 * nothing else. It refuses text that could be read two ways or could not be written again as it is: a byte-order mark
 * before it, a number that is not kept as it is written, a negative zero, an object that names a member twice, names
 * being compared after unescaping, and a lone surrogate or a noncharacter in a name or a string. A number is kept where
 * the double it is read as, written again in its shortest form, is the same number. So a whole number whose double is
 * written otherwise, a number with more digits than a double holds, one nearer to nought than a double reaches and one
 * beyond the largest double are refused: such a number goes as a string.
 *
 * The text is first held to be whole Unicode text. It is then read once, from left to right, and refused at the first
 * fault met; the characters of a string are looked at where it ends. Nesting of any depth is read without recursion.
 */
export function readJson(json: string | Uint8Array): unknown {
  const text = typeof json === "string" ? json : textOf(json);
  if (!text.isWellFormed()) {
    throw refusal("lone-surrogate", "the JSON text is not whole Unicode text: it holds a lone surrogate itself");
  }
  if (text.startsWith("\ufeff")) {
    throw refusal("byte-order-mark", "the JSON text begins with a byte-order mark");
  }
  const end = text.length;
  let at = 0;

  const notJson = (what: string): Error => refusal("not-json", `the text is not JSON: ${what} at ${at}`);

  const space = (): void => {
    while (at < end) {
      const c = text[at];
      if (c !== " " && c !== "\t" && c !== "\n" && c !== "\r") {
        return;
      }
      at++;
    }
  };

  const string = (): string => {
    at++;
    let out = "";
    for (;;) {
      PLAIN.lastIndex = at;
      const run = PLAIN.exec(text) as RegExpExecArray;
      out += run[0];
      at += run[0].length;
      if (at >= end) {
        throw notJson("a string that does not end");
      }
      const c = text[at] as string;
      if (c === '"') {
        const [unfit] = UNFIT.exec(out) ?? [];
        if (unfit !== undefined) {
          const word = LONE_SURROGATE.test(unfit) ? "lone-surrogate" : "noncharacter";
          throw refusal(word, `the string that ends at ${at} holds U+${unfit.codePointAt(0)?.toString(16).toUpperCase()}`);
        }
        at++;
        return out;
      }
      if (c !== "\\") {
        throw notJson("a control character in a string");
      }
      const e = text[at + 1];
      if (e === "u") {
        const digits = text.slice(at + 2, at + 6);
        if (!HEX4.test(digits)) {
          throw notJson("a \\u escape without four hex digits");
        }
        out += String.fromCharCode(Number.parseInt(digits, 16));
        at += 6;
      } else if (e !== undefined && e in ESCAPES) {
        out += ESCAPES[e];
        at += 2;
      } else {
        throw notJson("an escape JSON does not have");
      }
    }
  };

  const number = (): number => {
    const match = numberAt(text, at);
    if (match === null) {
      throw notJson("a number expected");
    }
    const literal = match[0];
    at += literal.length;
    const value = Number(literal);
    if (!Number.isFinite(value)) {
      throw refusal("inexact-number", `the number ${shown(literal)} is beyond the largest double`);
    }
    if (said(literal) !== said(String(value))) {
      throw refusal("inexact-number", `the number ${shown(literal)} is not held as it is written`);
    }
    if (Object.is(value, -0)) {
      throw refusal("negative-zero", `the number ${shown(literal)} is a negative zero`);
    }
    return value;
  };

  // The name of an object's next member, up to its value. Every member before it is in the object already.
  const name = (object: Record<string, unknown>): string => {
    if (text[at] !== '"') {
      throw notJson("a member name expected");
    }
    const read = string();
    if (Object.hasOwn(object, read)) {
      throw refusal("duplicate-member", `an object names the member ${JSON.stringify(shown(read))} twice`);
    }
    space();
    if (text[at] !== ":") {
      throw notJson("a colon expected");
    }
    at++;
    return read;
  };

  const stack: Frame[] = [];
  for (;;) {
    space();
    let value: unknown;
    const c = text[at];
    if (c === "{") {
      at++;
      space();
      const object: Record<string, unknown> = {};
      if (text[at] === "}") {
        at++;
        value = object;
      } else {
        stack.push({ object, name: name(object) });
        continue;
      }
    } else if (c === "[") {
      at++;
      space();
      if (text[at] === "]") {
        at++;
        value = [];
      } else {
        stack.push({ array: [] });
        continue;
      }
    } else if (c === '"') {
      value = string();
    } else if (c === "-" || (c !== undefined && c >= "0" && c <= "9")) {
      value = number();
    } else if (text.startsWith("true", at)) {
      at += 4;
      value = true;
    } else if (text.startsWith("false", at)) {
      at += 5;
      value = false;
    } else if (text.startsWith("null", at)) {
      at += 4;
      value = null;
    } else {
      throw notJson("a value expected");
    }
    for (;;) {
      const top = stack[stack.length - 1];
      if (top === undefined) {
        space();
        if (at !== end) {
          throw notJson("text after the value");
        }
        return value;
      }
      if ("array" in top) {
        top.array.push(value);
      } else {
        // Defined and not assigned, so that a member named `__proto__` is a member like any other.
        Object.defineProperty(top.object, top.name, { value, writable: true, enumerable: true, configurable: true });
      }
      space();
      if (text[at] === ",") {
        at++;
        if ("object" in top) {
          space();
          top.name = name(top.object);
        }
        break;
      }
      if (text[at] !== ("array" in top ? "]" : "}")) {
        throw notJson("a comma or the end of the container expected");
      }
      at++;
      stack.pop();
      value = "array" in top ? top.array : top.object;
    }
  }
}
