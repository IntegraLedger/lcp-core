import { refused } from "./refusal.js";

const NUMBER = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
const WHOLE = /^-?(?:0|[1-9][0-9]*)$/;
const PLAIN = /[^"\\\u0000-\u001f]*/y;
const HEX4 = /^[0-9a-fA-F]{4}$/;
const LARGEST_EXACT = 2n ** 53n - 1n;
const ESCAPES: Record<string, string> = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

type Frame = { array: unknown[] } | { object: Record<string, unknown>; names: Set<string>; name: string };

/**
 * A JSON value (RFC 8259) from its text, refusing text that could be read two ways: a byte-order mark before it, a
 * number literal whose value a double does not hold (a whole number beyond 2^53 - 1 in magnitude, or any number
 * beyond the largest double), and an object that names a member twice, names being compared after unescaping.
 *
 * The text is read once, from left to right, and refused at the first fault met. Nesting of any depth is read
 * without recursion.
 */
export function readJson(text: string): unknown {
  if (typeof text !== "string") {
    throw refused("wrong-type", "JSON text is a string");
  }
  if (text.startsWith("\ufeff")) {
    throw refused("byte-order-mark", "the JSON text begins with a byte-order mark");
  }
  const end = text.length;
  let at = 0;

  const notJson = (what: string): Error => refused("not-json", `the text is not JSON: ${what} at ${at}`);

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
    NUMBER.lastIndex = at;
    const match = NUMBER.exec(text);
    if (match === null) {
      throw notJson("a number expected");
    }
    const literal = match[0];
    at += literal.length;
    if (WHOLE.test(literal)) {
      const digits = literal.startsWith("-") ? literal.slice(1) : literal;
      if (digits.length > 16 || BigInt(digits) > LARGEST_EXACT) {
        throw refused("inexact-number", `the whole number ${literal.slice(0, 40)} is too large to be held exactly`);
      }
    }
    const value = Number(literal);
    if (!Number.isFinite(value)) {
      throw refused("inexact-number", `the number ${literal.slice(0, 40)} is beyond the largest double`);
    }
    return value;
  };

  const name = (frame: { names: Set<string> }): string => {
    if (text[at] !== '"') {
      throw notJson("a member name expected");
    }
    const read = string();
    if (frame.names.has(read)) {
      throw refused("duplicate-member", `an object names the member ${JSON.stringify(read)} twice`);
    }
    frame.names.add(read);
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
      const frame = { object: {} as Record<string, unknown>, names: new Set<string>(), name: "" };
      if (text[at] === "}") {
        at++;
        value = frame.object;
      } else {
        frame.name = name(frame);
        stack.push(frame);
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
        Object.defineProperty(top.object, top.name, { value, writable: true, enumerable: true, configurable: true });
      }
      space();
      if (text[at] === ",") {
        at++;
        if ("object" in top) {
          space();
          top.name = name(top);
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
