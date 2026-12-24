import { refused } from "./refusal.js";

const UUID_FORM = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ISSUED_FORM = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

export interface AtrParts {
  /** A UUID in its canonical lowercase 8-4-4-4-12 form, made at random. */
  id: string;
  /** A UTC date-time of the form YYYY-MM-DDTHH:MM:SSZ. */
  issued: string;
  /** The parties' content, carried unchanged. */
  content: Uint8Array;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function requireIssued(issued: string): void {
  if (typeof issued !== "string") {
    throw refused("wrong-type", "issued is not a string");
  }
  const match = ISSUED_FORM.exec(issued);
  if (match === null) {
    throw refused("bad-form", `issued is not a UTC date-time of the form YYYY-MM-DDTHH:MM:SSZ: ${String(issued)}`);
  }
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number) as [
    number, number, number, number, number, number,
  ];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month) || hour > 23 || minute > 59 || second > 59) {
    throw refused("bad-form", `issued is not a real date-time: ${issued}`);
  }
}

/**
 * The ATR's exact bytes: the UTF-8 header "atr: 1\nid: <id>\nissued: <issued>\n\n" followed by the content
 * bytes unchanged.
 */
export function assembleAtr(parts: AtrParts): Uint8Array<ArrayBuffer> {
  if (typeof parts !== "object" || parts === null) {
    throw refused("wrong-type", "the ATR's parts are an object");
  }
  const { id, issued, content } = parts;
  if (typeof id !== "string") {
    throw refused("wrong-type", "id is not a string");
  }
  if (!UUID_FORM.test(id)) {
    throw refused("bad-form", `id is not a UUID in canonical lowercase form: ${String(id)}`);
  }
  requireIssued(issued);
  if (!(content instanceof Uint8Array)) {
    throw refused("wrong-type", "content is not bytes");
  }
  const header = new TextEncoder().encode(`atr: 1\nid: ${id}\nissued: ${issued}\n\n`);
  const atr = new Uint8Array(header.length + content.length);
  atr.set(header, 0);
  atr.set(content, header.length);
  return atr;
}
