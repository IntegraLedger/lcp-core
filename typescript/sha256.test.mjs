// H is computed by the package's own SHA-256. Here it is held against the one that Node.js has.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { hashAtr, writeHashHex } from "@integraledger/lcp-core";

test("H of every length from 0 to 300 bytes is the digest that Node.js gives", () => {
  const file = Uint8Array.from({ length: 300 }, (_, i) => (i * 167 + 13) % 256);
  for (let length = 0; length <= file.length; length++) {
    const bytes = file.subarray(0, length);
    assert.equal(writeHashHex(hashAtr(bytes)), `0x${createHash("sha256").update(bytes).digest("hex")}`, `${length} bytes`);
  }
});
