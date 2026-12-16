# Security policy

## Reporting a vulnerability

Report a vulnerability privately, through GitHub's
[private vulnerability reporting](https://github.com/IntegraLedger/lcp-core/security/advisories/new) on this
repository. Do not open a public issue or pull request for it.

Include:

- the package, `@integraledger/lcp-core` or `integraledger-lcp-core`, and its version, or the commit;
- the function involved, and whether both languages are affected;
- the smallest input that shows the problem, and what the package returned;
- what the problem allows, and under which conditions.

The maintainers acknowledge the report in the advisory, work on a fix with you there, and publish the advisory with
the fixed release. Credit is given to the reporter unless you ask otherwise.

## Supported versions

Security fixes are released for the latest published version of each package.

## What counts

The packages' one job is to be exact about the ATR and H, so a vulnerability is anything that breaks that:

- `assembleAtr` or `hashAtr` giving two different results for the same input, or the same result for different
  input;
- `hashesEqual` accepting two different hashes, or a value that is not a 32-byte hash;
- a reader of H's forms returning a hash the text or object does not hold, or reading H from a reference of another
  type;
- `readJson`, `readDiscoveryDocument` or a base64 decoder accepting a text that could be read two ways, or the
  TypeScript and Python packages reading the same text differently;
- `canonicalJson` giving two texts for the same value, or one text for different values;
- a crafted input that makes a function use unbounded memory or time, or fail in a way other than a refusal with its
  `code`.

## What does not

By design, the packages read no ledger, judge no terms, hold no keys and say nothing about how a payment is made.
A report that relies on one of these is not a vulnerability in this repository.

## Bugs that are not vulnerabilities

Open a [public issue](https://github.com/IntegraLedger/lcp-core/issues).
