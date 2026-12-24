import { sha256 } from "./hash.js";
import { refused } from "./refusal.js";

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
  return steps.reverse().join("");
}

type Work =
  | { text: string }
  | { leave: object }
  | { value: unknown; place: Place }
  | { array: unknown[]; index: number; place: Place }
  | { record: Record<string, unknown>; key: string; place: Place };

/**
 * The canonical text, written without recursion: a value of any depth is written or refused the same way. A value
 * that contains itself has no JSON form.
 */
function serialize(root: unknown): string {
  const out: string[] = [];
  const open = new Set<object>();
  const work: Work[] = [{ value: root, place: { parent: null, step: "$" } }];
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
    if ("array" in item) {
      if (!(item.index in item.array)) {
        throw refused("no-json-form", `${pathOf(item.place)}: the array has a hole`);
      }
      work.push({ value: item.array[item.index], place: item.place });
      continue;
    }
    if ("record" in item) {
      if (!item.key.isWellFormed()) {
        throw refused("no-json-form", `${pathOf(item.place)}: a member name holds a lone surrogate`);
      }
      out.push(`${JSON.stringify(item.key)}:`);
      work.push({ value: item.record[item.key], place: { parent: item.place, step: `.${item.key}` } });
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
          throw refused("no-json-form", `${pathOf(place)}: ${value} has no JSON form`);
        }
        out.push(JSON.stringify(value));
        continue;
      case "string":
        if (!value.isWellFormed()) {
          throw refused("no-json-form", `${pathOf(place)}: the string holds a lone surrogate`);
        }
        out.push(JSON.stringify(value));
        continue;
      case "object": {
        if (open.has(value)) {
          throw refused("no-json-form", `${pathOf(place)}: the value contains itself`);
        }
        if (Array.isArray(value)) {
          open.add(value);
          const items: Work[] = [{ text: "[" }];
          for (let i = 0; i < value.length; i++) {
            if (i !== 0) {
              items.push({ text: "," });
            }
            items.push({ array: value, index: i, place: { parent: place, step: `[${i}]` } });
          }
          items.push({ text: "]" }, { leave: value });
          for (let k = items.length - 1; k >= 0; k--) {
            work.push(items[k] as Work);
          }
          continue;
        }
        const prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null) {
          throw refused("no-json-form", `${pathOf(place)}: only plain objects have a JSON form`);
        }
        open.add(value);
        const record = value as Record<string, unknown>;
        const members: Work[] = [{ text: "{" }];
        Object.keys(record)
          .sort()
          .forEach((key, i) => {
            if (i !== 0) {
              members.push({ text: "," });
            }
            members.push({ record, key, place });
          });
        members.push({ text: "}" }, { leave: value });
        for (let k = members.length - 1; k >= 0; k--) {
          work.push(members[k] as Work);
        }
        continue;
      }
      default:
        throw refused("no-json-form", `${pathOf(place)}: a ${typeof value} has no JSON form`);
    }
  }
  return out.join("");
}

/** The JSON Canonicalization Scheme (RFC 8785) text of a JSON value. */
export function canonicalJson(value: unknown): string {
  return serialize(value);
}

/** The SHA-256 digest of the UTF-8 bytes of a JSON value's canonical text. */
export function canonicalJsonDigest(value: unknown): Uint8Array<ArrayBuffer> {
  return sha256(new TextEncoder().encode(canonicalJson(value)));
}
