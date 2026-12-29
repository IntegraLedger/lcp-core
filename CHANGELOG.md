# Changelog

The releases of lcp-core from version 1.0.0 on, newest first: `@integraledger/lcp-core` on npm and
`integraledger-lcp-core` on PyPI, which are released together under one version. What no later version changes is on the
[page of the packages](https://github.com/IntegraLedger/lcp-core#what-will-not-change).

## 1.0.0 - 2026-12-29

Pure functions for the Legal Context Protocol, in TypeScript and in Python, with one behaviour and no dependency:

- H, the SHA-256 of a file's exact bytes, whatever the file's format; whether two H are the same; and the forms that H
  is written in, each with its reader.
- The seller's discovery document, written and read. A member that the package does not know is kept.
- One exact reader of JSON, from text or from a file's bytes, which refuses what could be read two ways; canonical JSON
  (RFC 8785) and its digest.
- Base64, standard and URL-safe, each read in one spelling only.
- `refusals.json`: the words by which an input is refused, each with its one meaning.
- The vectors: cases for every function, independent of any language, which both packages pass and ship.

The TypeScript package runs in Node.js from version 24, in browsers and in workers. The Python package runs on Python
3.12 and later.
