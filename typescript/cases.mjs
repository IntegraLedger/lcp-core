// Runs the cases of ../vectors, as ../vectors/README.md says a runner does, against a build of the package on whatever
// runtime it is given. Nothing here belongs to one runtime.
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const names = (value) => Object.keys(value).sort().join();
const bytesOf = (hex) => Uint8Array.from(hex.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

// What JSON has no form for: each is written as an object of one member, by one of these names.
const WRITTEN = {
  bytes: bytesOf,
  repeat: (parts) => parts.map(([text, count]) => text.repeat(count)).join(""),
  utf16: (hex) => String.fromCharCode(...(hex.match(/..../g) ?? []).map((unit) => Number.parseInt(unit, 16))),
  double: (hex) => new DataView(bytesOf(hex).buffer).getFloat64(0),
  whole: BigInt,
  members: (members) => Object.fromEntries(members),
  circular: () => {
    const list = [];
    list.push(list);
    return list;
  },
  foreign: () => () => undefined,
};

/** A value of a case, as the function takes or gives it. */
export function read(value) {
  if (Array.isArray(value)) return value.map(read);
  if (!isObject(value)) return value;
  const [name] = Object.keys(value);
  if (names(value) === name && Object.hasOwn(WRITTEN, name)) return WRITTEN[name](read(value[name]));
  return Object.fromEntries(Object.entries(value).map(([member, held]) => [member, read(held)]));
}

/** Whether two values are one: of one type, and the same member for member. */
export function same(a, b) {
  if (a instanceof Uint8Array || b instanceof Uint8Array) {
    return a instanceof Uint8Array && b instanceof Uint8Array && a.join() === b.join();
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => same(item, b[i]));
  if (isObject(a) && isObject(b)) return names(a) === names(b) && Object.keys(a).every((name) => same(a[name], b[name]));
  return Object.is(a, b);
}

/** What came of a case: "holds", "not run" and why, or "fails" and why. */
function run(core, words, { function: name, input, output, refusal }) {
  if (typeof core[name] !== "function") return ["not run", `no function ${name}`];
  if (refusal !== undefined && !words.includes(refusal)) return ["not run", `no word ${refusal}`];
  let given;
  try {
    given = core[name](...read(input));
  } catch (error) {
    // A refusal carries its word as `code`. Whatever else is thrown is no refusal, and the case fails.
    const said = error?.code;
    return refusal !== undefined && said === refusal ? ["holds"] : ["fails", `refused as ${said}: ${error}`];
  }
  return refusal === undefined && same(given, read(output)) ? ["holds"] : ["fails", "gave another answer"];
}

/** Runs every case of the files, given by name, and says what came of each. `words` are those of refusals.json. */
export function runCases(core, words, files) {
  return Object.entries(files).flatMap(([file, { cases }]) =>
    cases.map((each) => {
      const [came, why] = run(core, words, each);
      return { case: `${file}: ${each.name}`, function: each.function, came, why };
    }),
  );
}
