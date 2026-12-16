// Refuses the build if the source imports anything but its own files and the platform's built-in modules, or if its
// text names a network call, a clock, a timer, a read of the environment, a file read or write, or randomness.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const source = resolve(import.meta.dirname, "src");
const IMPORT = /(?<![\w$."'`])(?:from|import)\s*\(?\s*["']([^"']+)["']/g;

// Each category: the built-in modules that do it, named without "node:", and the code that does it.
const FORBIDDEN = {
  "a network call": {
    modules: ["http", "https", "http2", "net", "dgram", "dns", "tls"],
    code: [/\bfetch\b/, /\bXMLHttpRequest\b/, /\bWebSocket\b/],
  },
  "a clock": {
    modules: ["perf_hooks"],
    code: [
      /\bDate\s*\.\s*now\b/,
      /\bnew\s+Date\b(?!\s*\(\s*[^\s)])/,
      /(?<!\bnew\s+)\bDate\s*\(/,
      /\bperformance\s*\.\s*now\b/,
      /\bprocess\s*\.\s*(?:hrtime|uptime)\b/,
      /\bTemporal\s*\.\s*Now\b/,
    ],
  },
  "a timer": {
    modules: ["timers"],
    code: [/\bsetTimeout\b/, /\bsetInterval\b/, /\bsetImmediate\b/, /\bqueueMicrotask\b/, /\bprocess\s*\.\s*nextTick\b/],
  },
  "a read of the environment": {
    modules: ["process"],
    code: [/\bprocess\s*\.\s*(?:env|argv|argv0|execArgv)\b/, /\bDeno\s*\.\s*(?:env|args)\b/, /\bimport\s*\.\s*meta\s*\.\s*env\b/],
  },
};

const IMPURE = {
  "a file read or write": {
    modules: ["fs"],
    code: [],
  },
  "randomness": {
    modules: [],
    code: [
      /\bMath\s*\.\s*random\b/,
      /\bgetRandomValues\b/,
      /\brandom(?:Bytes|UUID|Int|Fill|FillSync)\b/,
      /\bgenerate(?:Key|KeySync|KeyPair|KeyPairSync|Prime|PrimeSync)\b/,
    ],
  },
};

const CATEGORIES = { ...FORBIDDEN, ...IMPURE };

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

function categoryOfModule(specifier) {
  const name = specifier.startsWith("node:") ? specifier.slice("node:".length) : specifier;
  for (const [category, { modules }] of Object.entries(CATEGORIES)) {
    if (modules.some((module) => name === module || name.startsWith(`${module}/`))) {
      return category;
    }
  }
  return null;
}

const crossings = [];
for (const file of readdirSync(source, { recursive: true })) {
  if (!String(file).endsWith(".ts")) {
    continue;
  }
  const path = join(source, String(file));
  const where = relative(source, path);
  const text = readFileSync(path, "utf8");
  for (const match of text.matchAll(IMPORT)) {
    const specifier = match[1];
    const at = `${where}:${lineOf(text, match.index)}`;
    const category = categoryOfModule(specifier);
    if (category !== null) {
      crossings.push(`${at} imports ${specifier}: ${category}`);
    } else if (specifier.startsWith(".")) {
      if (relative(source, resolve(dirname(path), specifier)).split(sep)[0] === "..") {
        crossings.push(`${at} imports ${specifier}, outside the core's source`);
      }
    } else if (!specifier.startsWith("node:")) {
      crossings.push(`${at} imports ${specifier}: the core imports nothing but its own files and built-in modules`);
    }
  }
  for (const [category, { code }] of Object.entries(CATEGORIES)) {
    for (const pattern of code) {
      for (const match of text.matchAll(new RegExp(pattern.source, "g"))) {
        crossings.push(`${where}:${lineOf(text, match.index)} ${match[0]}: ${category}`);
      }
    }
  }
}

if (crossings.length !== 0) {
  console.error(`boundaries crossed:\n${crossings.join("\n")}`);
  process.exit(1);
}
