import { refusal, shown } from "./refusal.js";
import { sha256 } from "./sha256.js";

/** Where a value sits, built into a path only when a refusal names it. */
interface Place {
  parent: Place | null;
  step: string;
}

function pathOf(place: Place): string {
  const steps: string[] = [];
  for (let at: Place | null = place; at !== null; at = at.parent) {
    steps.push(at.step);
  }
  return shown(steps.reverse().join(""));
}

/**
 * Whether a value is a plain object: one that has no prototype, or whose prototype has none. The language's own
 * Object.prototype is such a prototype, and every realm has one of its own.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}

/** What is still to be written: a text as it is, a value, or the end of a list or an object. */
type Work = { text: string } | { leave: object } | { value: unknown; place: Place };

/**
 * The JSON Canonicalization Scheme (RFC 8785) text of a JSON value. A lone surrogate has no such text and is refused. A
 * negative zero is written as `0`, and a noncharacter as it is, as that scheme writes them. It is written without
 * recursion: a value of any depth is written or refused the same way. A value that contains itself has no JSON form.
 */
export function canonicalJson(value: unknown): string {
  const out: string[] = [];
  const open = new Set<object>();
  const work: Work[] = [{ value, place: { parent: null, step: "$" } }];
  while (work.length !== 0) {
    const item = work.pop() as Work;
    if ("text" in item) {
      out.push(item.text);
      continue;
    }
    if ("leave" in item) {
      open.delete(item.leave);
      continue;
    }
    const { value, place } = item;
    if (value === null) {
      out.push("null");
      continue;
    }
    switch (typeof value) {
      case "boolean":
        out.push(value ? "true" : "false");
        continue;
      case "number":
        if (!Number.isFinite(value)) {
          throw refusal("no-json-form", `${pathOf(place)}: ${value} has no JSON form`);
        }
        // RFC 8785 writes a number as ECMAScript does, which is how the language's own JSON writes it.
        out.push(JSON.stringify(value));
        continue;
      case "bigint": {
        const double = Number(value);
        if (!Number.isFinite(double) || BigInt(double) !== value) {
          throw refusal("inexact-number", `${pathOf(place)}: no double is this whole number`);
        }
        out.push(JSON.stringify(double));
        continue;
      }
      case "string":
        if (!value.isWellFormed()) {
          throw refusal("no-json-form", `${pathOf(place)}: the string holds a lone surrogate`);
        }
        out.push(JSON.stringify(value));
        continue;
      case "object": {
        if (open.has(value)) {
          throw refusal("no-json-form", `${pathOf(place)}: the value contains itself`);
        }
        const items: Work[] = [];
        if (Array.isArray(value)) {
          items.push({ text: "[" });
          for (let i = 0; i < value.length; i++) {
            if (i !== 0) {
              items.push({ text: "," });
            }
            items.push({ value: value[i], place: { parent: place, step: `[${i}]` } });
          }
          items.push({ text: "]" });
        } else if (isPlainObject(value)) {
          items.push({ text: "{" });
          // RFC 8785 sorts names by their UTF-16 code units, which is the order that the language sorts strings in.
          Object.keys(value)
            .sort()
            .forEach((key, i) => {
              if (!key.isWellFormed()) {
                throw refusal("no-json-form", `${pathOf(place)}: a member name holds a lone surrogate`);
              }
              if (i !== 0) {
                items.push({ text: "," });
              }
              items.push({ text: `${JSON.stringify(key)}:` }, { value: value[key], place: { parent: place, step: `.${key}` } });
            });
          items.push({ text: "}" });
        } else {
          throw refusal("no-json-form", `${pathOf(place)}: only plain objects have a JSON form`);
        }
        open.add(value);
        items.push({ leave: value });
        for (const next of items.reverse()) {
          work.push(next);
        }
        continue;
      }
      default:
        throw refusal("no-json-form", `${pathOf(place)}: a value of the type ${typeof value} has no JSON form`);
    }
  }
  return out.join("");
}

/** The SHA-256 digest of the UTF-8 bytes of a JSON value's canonical text. */
export function canonicalJsonDigest(value: unknown): Uint8Array<ArrayBuffer> {
  return sha256(new TextEncoder().encode(canonicalJson(value)));
}
