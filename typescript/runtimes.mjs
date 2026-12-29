// Runs every case of the vectors against a build of this package where a page and a Worker run it: in Chrome, in Firefox,
// in WebKit and in workerd, the runtime of Cloudflare Workers. Each is given the package's own modules as they ship, with
// no bundler between, and has to give case for case what Node.js gives, and to find one case that is made wrong.
//
//   CHROME=… FIREFOX=… WEBKIT=… WORKERD=… node runtimes.mjs [the package's folder]
//
// Each variable names a program: Chrome or Chromium; Firefox; a WebKit that opens the address it is given without a
// window, as `pw_run.sh` of Playwright's build does; and workerd. The folder is this one, after a build, or a packed
// package that was unpacked.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { runCases } from "./cases.mjs";

const here = import.meta.dirname;
const shipped = resolve(process.argv[2] ?? here);
const PATIENCE = 120_000;
// A Worker is run as of each of these days, since what that runtime gives a Worker goes by the day that it is asked for.
const AS_OF = ["2023-01-01", "2026-08-04"];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json" };

const programs = Object.fromEntries(["CHROME", "FIREFOX", "WEBKIT", "WORKERD"].map((name) => [name, process.env[name]]));
const unnamed = Object.keys(programs).filter((name) => !programs[name]);
assert.deepEqual(unnamed, [], "each of these names a program to run the cases in");

const json = (...path) => JSON.parse(readFileSync(join(shipped, ...path), "utf8"));
const names = readdirSync(join(shipped, "vectors")).filter((name) => name.endsWith(".json"));
const files = Object.fromEntries(names.map((name) => [name, json("vectors", name)]));
const spoiled = structuredClone(files);
spoiled["hash.json"].cases[0].output = { bytes: "00" };
const given = { words: Object.keys(json("refusals.json").words), files, spoiled };

// What every runtime is held to: what Node.js gives, of the cases as they are and of those with one made wrong.
const core = await import(pathToFileURL(join(shipped, "dist", "index.js")).href);
const expected = [files, spoiled].map((each) => runCases(core, given.words, each));
const [asTheyAre, withOneWrong] = expected.map((results) => results.filter(({ came }) => came !== "holds"));
assert.deepEqual(asTheyAre, [], "every case holds in Node.js");
assert.equal(withOneWrong.length, 1, "the case that is wrong is found in Node.js");

// What a page and a Worker load: the package's modules, the runner of the cases, and the cases.
const site = mkdtempSync(join(tmpdir(), "lcp-core-runtimes-"));
cpSync(join(shipped, "dist"), join(site, "dist"), { recursive: true });
cpSync(join(here, "cases.mjs"), join(site, "cases.mjs"));
const built = readdirSync(join(site, "dist"), { recursive: true }).filter((name) => name.endsWith(".js"));
const modules = ["worker.mjs", "run.mjs", "cases.mjs", ...built.map((name) => `dist/${name}`)];
writeFileSync(join(site, "given.json"), JSON.stringify(given));
writeFileSync(
  join(site, "run.mjs"),
  `import * as core from "./dist/index.js";
import { runCases } from "./cases.mjs";
// What no case can write, and runtimes differ in: bytes that lie in memory which can change its size.
const growing = new Uint8Array(new ArrayBuffer(3, { maxByteLength: 8 }));
growing.set([0x5b, 0x31, 0x5d]);
export const run = ({ words, files, spoiled }) => ({
  results: [files, spoiled].map((each) => runCases(core, words, each)),
  ofGrowingMemory: [core.readJson(growing), core.writeHashHex(core.hashAtr(growing))],
  where: globalThis.navigator?.userAgent,
});
`,
);
writeFileSync(
  join(site, "page.html"),
  `<!doctype html><meta charset="utf-8"><script type="module">
let said;
try {
  const { run } = await import("./run.mjs");
  said = run(await (await fetch("./given.json")).json());
} catch (error) {
  said = { threw: String(error) };
}
await fetch("./said", { method: "POST", body: JSON.stringify(said) });
</script>
`,
);
writeFileSync(
  join(site, "worker.mjs"),
  `import { run } from "./run.mjs";
import given from "./given.json";
export default { fetch: () => Response.json(run(given)) };
`,
);

/** Holds what a runtime said to what Node.js gave, and says so. `is` is what the runtime calls itself. */
function hold(name, is, { results, ofGrowingMemory, where, threw }) {
  assert.equal(threw, undefined, `${name} threw`);
  assert.match(where, is, `the program that is named for ${name} is another`);
  assert.deepEqual(results, JSON.parse(JSON.stringify(expected)), `${name} gives what Node.js gives, case for case`);
  const h = core.writeHashHex(core.hashAtr(new TextEncoder().encode("[1]")));
  assert.deepEqual(ofGrowingMemory, [[1], h], `${name} reads bytes in memory that can grow`);
  console.log(`${name}: ${results[0].length} cases hold, and the one that is wrong is found (${where})`);
}

/** What a program says once it is started. It is given so long to say it, and is then stopped with all that it started. */
async function saidBy(name, program, flags, said) {
  const child = spawn(program, flags, { detached: true, stdio: "ignore" });
  const failed = new Promise((_, fail) => child.once("error", fail));
  const silence = wait(PATIENCE, undefined, { ref: false }).then(() =>
    assert.fail(`${name} said nothing in ${PATIENCE / 1000} seconds`),
  );
  try {
    return await Promise.race([said, failed, silence]);
  } finally {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      // It has ended by itself.
    }
  }
}

// A page is served the site, and sends back what it found.
let heard;
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if (pathname === "/said") {
    const parts = [];
    request.on("data", (part) => parts.push(part)).on("end", () => {
      response.end();
      heard(JSON.parse(Buffer.concat(parts).toString("utf8")));
    });
    return;
  }
  try {
    const body = readFileSync(join(site, pathname));
    response.writeHead(200, { "content-type": TYPES[extname(pathname)] }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

async function inBrowser(name, is, program, flags) {
  const profile = mkdtempSync(join(site, "profile-"));
  const page = `http://127.0.0.1:${server.address().port}/page.html`;
  const said = new Promise((done) => (heard = done));
  hold(name, is, await saidBy(name, program, flags(profile, page), said));
}

async function inWorker(asOf) {
  const name = `workerd, as of ${asOf}`;
  const port = await new Promise((done) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
  const listed = modules.map((path) => `(name = "${path}", esModule = embed "${path}")`).join(", ");
  writeFileSync(
    join(site, "config.capnp"),
    `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [(name = "it", worker = .it)],
  sockets = [(name = "http", address = "127.0.0.1:${port}", http = (), service = "it")]);
const it :Workerd.Worker = (compatibilityDate = "${asOf}",
  modules = [${listed}, (name = "given.json", json = embed "given.json")]);
`,
  );
  // It is asked again until it answers, or until it is stopped.
  const asked = new AbortController();
  const answer = async () => {
    while (!asked.signal.aborted) {
      const response = await fetch(`http://127.0.0.1:${port}/`, { signal: asked.signal }).catch(() => undefined);
      if (response !== undefined) return response.json();
      await wait(100);
    }
    return undefined;
  };
  try {
    hold(name, /^Cloudflare-Workers$/, await saidBy(name, programs.WORKERD, ["serve", join(site, "config.capnp")], answer()));
  } finally {
    asked.abort();
  }
}

try {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const chrome = ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run"];
  await inBrowser("Chrome", /Chrome\//, programs.CHROME, (profile, page) => [...chrome, `--user-data-dir=${profile}`, page]);
  await inBrowser("Firefox", /Firefox\//, programs.FIREFOX, (profile, page) => ["--headless", "--no-remote", "--profile", profile, page]);
  await inBrowser("WebKit", /^(?!.*Chrome\/).*AppleWebKit\//, programs.WEBKIT, (_, page) => ["--headless", page]);
  for (const asOf of AS_OF) await inWorker(asOf);
} finally {
  server.close();
  server.closeAllConnections();
  rmSync(site, { recursive: true, force: true });
}
