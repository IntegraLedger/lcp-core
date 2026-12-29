# lcp-core

Functions for the [Legal Context Protocol](https://legalcontextprotocol.org/)
(LCP): the SHA-256 hash (H) of a file's bytes and the forms it is written in, and the seller's discovery document.
Beside them stand exact JSON and base64. In TypeScript and in Python, with vectors for any other language.

```ts
import { hashAtr, writeHashHex } from "@integraledger/lcp-core";

const file = new TextEncoder().encode("Terms of sale. One report, for 5.00 USDC. No refunds.\n");
console.log(writeHashHex(hashAtr(file)));
```

```text
0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500
```

Under the protocol a seller's terms are a file, the **Agentic Transaction Record (ATR)**, and **H**, the SHA-256 of
the file's exact bytes, is what the parties' acts name. The file may be of any format (LCP §2.3).

Every function needs nothing but its input: no network, clock, timer, environment, file or randomness. The same input
always gives the same output. No function knows a ledger or a payment protocol.

## Packages

| Language | Package | Install | Its page |
|---|---|---|---|
| TypeScript | [`@integraledger/lcp-core`](https://www.npmjs.com/package/@integraledger/lcp-core) | `npm install @integraledger/lcp-core` | [`typescript/`](./typescript) |
| Python | [`integraledger-lcp-core`](https://pypi.org/project/integraledger-lcp-core/) | `pip install integraledger-lcp-core` | [`python/`](./python) |

Both are released together under one version, and give the same answers. This page says what the functions do, by
their names in TypeScript; in Python a name is written `hash_atr`. The [changelog](./CHANGELOG.md) says what
each release from 1.0.0 on holds.

## The functions

*Bytes* are the language's own bytes, `Uint8Array` or `bytes`, and never text that spells them out. *Text* is a
string. One given for the other is refused, but where a function takes either.

**The protocol's: for a file of any format**

| Function | Takes | Gives |
|---|---|---|
| `hashAtr` | the file: bytes, any number of them | H: 32 bytes |
| `hashesEqual` | two H: 32 bytes each | true or false |
| `writeHashHex`, `readHashHex` | H: 32 bytes; its hex: text | text, `0x` and 64 lowercase digits; H, from digits in either case (LCP §2.5) |
| `writeHashLcpString`, `readHashLcpString` | H: 32 bytes; its string: text | text, `lcp:sha256:0x…`; H, or nothing where the type is not `sha256` (LCP §8.2) |
| `writeLegalContext`, `readLegalContext` | H: 32 bytes, and the link: text; the object | the object `{ type, value, legalContextUrl }`, all text; H and the link, or nothing where the type is not `sha256` (LCP §8.1, §8.2) |
| `writeHashBytes`, `readHashBytes` | H: 32 bytes | the same 32 bytes, a copy. H is its own raw form, so the two are one function |
| `buildDiscoveryDocument`, `readDiscoveryDocument` | the document's members; its JSON: text, or the file's bytes | text; the members ([below](#the-discovery-document)) |

- The string is split at its first two colons. Text that does not begin with `lcp:`, or has no second colon, is
  `bad-form`. Any other type is ignored, an empty one and one with an empty value too: `lcp::x` and `lcp:ipfs:` give
  nothing.
- A `legalContext` of another type gives nothing, whatever else is in it or missing. In one of type `sha256` the value
  and the link are required, and other members are passed over.
- A link is any text, an empty one too. Whether it is `https` (LCP §2.4, §8.1) is not checked.

**JSON and base64**

| Function | Takes | Gives |
|---|---|---|
| `readJson` | JSON: text, or the file's bytes | the value ([below](#reading-json)) |
| `canonicalJson` | a JSON value | its one text by RFC 8785 |
| `canonicalJsonDigest` | a JSON value | the SHA-256 of that text's UTF-8 bytes: 32 bytes |
| `encodeBase64`, `decodeBase64` | bytes; text | text, with padding (RFC 4648 §4); bytes |
| `encodeBase64Url`, `decodeBase64Url` | bytes; text | text, URL-safe and without padding (RFC 4648 §5); bytes |

**The writers take plain data.** `canonicalJson`, `canonicalJsonDigest` and `buildDiscoveryDocument` are for plain data:
objects, lists, text, numbers, true, false and null, as `readJson` gives them. Of any other value that a language has,
such as an object of a class or one that stands in for another, this page promises only what a case of the vectors
shows.

- `canonicalJson` refuses what has no JSON form: a number that is not finite, a lone surrogate, a value that holds
  itself, a value of a kind that JSON does not have (`no-json-form`).
- It writes a negative zero as `0`, and a noncharacter as it is, as RFC 8785 does. So of a text that `readJson` has
  read it gives a text that reads as the same value, and of a value from elsewhere that holds a noncharacter it gives
  one that `readJson` refuses.
- A whole number in a type that holds any (`int` in Python, `bigint` in TypeScript) is written where a double holds
  it, and is `inexact-number` where a double would round it.
- Bytes have one text in each form of base64. Any other is `bad-form`: other padding, white space, bits at the end
  that are not 0.

## Reading JSON

`readJson` and `readDiscoveryDocument` read JSON in this one way. A text that could be read two ways, or that could not
be written again as it is, is refused, by one of the [words](#refusals) below.

| The word | Such as |
|---|---|
| `not-json` | a leading nought, a raw control character in a string, a trailing comma, `NaN`; bytes that are not UTF-8 |
| `byte-order-mark` | U+FEFF before the text, in the text itself or as the first three bytes |
| `duplicate-member` | `{"a":1,"a":2}`, names being compared after their escapes are read |
| `lone-surrogate` | half of a pair, as itself anywhere in the text, or by an escape in a name or a string |
| `noncharacter` | U+FDD0 to U+FDEF, and the last two code points of each plane, such as U+FFFF and U+1FFFE |
| `inexact-number` | `9007199254740993`, `0.10000000000000001`, `1e-400`, `18446744073709551616`, `1e400` |
| `negative-zero` | `-0`, `-0.0`, `-0e5` |

- Bytes are read as UTF-8 (RFC 3629) and as nothing else, and before anything else: no overlong form, no surrogate
  and nothing beyond U+10FFFF is taken, whatever else the bytes hold. A byte-order mark stays in what is read, and is
  refused as one.
- A number is taken where the double that it is read as, written again in its shortest form, is the same number.
  `5.00`, `1e2` and `0.1` are taken, and so is `9007199254740992`. 2^64 written in its digits, `18446744073709551616`,
  is refused, though a double is that number: its shortest form is `18446744073709552000`, which is taken.
- The text is first held to be whole Unicode text (`lone-surrogate`): a half of a pair that stands in the text itself
  is refused, also where the other half is an escape. Then a byte-order mark is looked for. Then the text is read once
  from left to right, and the first fault that is met is named. The characters of a string are looked at where it
  ends, so a fault of grammar in it is named before a character that it may not hold. A number ends where the grammar
  ends it: `-01` is `-0` and then a `1`.
- Nothing is normalised: two spellings of one letter are two names.
- A character that shows nothing or turns the direction of text, such as U+200B or U+202E, is read, written and hashed
  as any other is: what a person sees of a text is not always all that is under H.

## The discovery document

Where the seller serves this document, and as what, is in LCP §2.1 and §2.2. Its members are those of LCP §2.4 and
§2.5.

| Member | Type | |
|---|---|---|
| `terms` | text | required |
| `termsFormat`, `returns`, `api` | text | |
| `atrHash` | H: 32 bytes in the members, hex in the JSON | |
| `acceptanceRequired` | true or false | |
| `disputeResolution` | an object of `method`, `jurisdiction`, `contact`, `clauseId`, `source`, `catalog`, each text | |
| `contact` | an object of `legal`, `technical`, each text | |

A member that is there has its type: null is `wrong-type`. The protocol lets the set grow, and has a field that is not
recognised ignored (LCP §2.5). So these functions do not interpret a member that is not in this table:
`readDiscoveryDocument` gives it as it was read, and `buildDiscoveryDocument` writes it as it is given, inside the two
objects as well, so that a document that is read and written again loses nothing. The text is written by RFC 8785, and
a document whose text `readDiscoveryDocument` would refuse is not written.

## Refusals

An input that is refused raises an error that carries one of these words as its `code`. The word is fixed; the message
is not.

| Word | Meaning |
|---|---|
| `wrong-type` | A value is of another type than the one asked for, or a member that has to be there is absent. |
| `wrong-length` | A hash is not 32 bytes. |
| `bad-form` | A value is of the type asked for and not in the form asked for. |
| `not-json` | What is given as JSON is not JSON text. |
| `byte-order-mark` | A byte-order mark stands before JSON text. |
| `duplicate-member` | An object names a member twice. |
| `lone-surrogate` | JSON text, or a name or a string in it, holds a surrogate that is not one of a pair. |
| `noncharacter` | A name or a string in JSON text holds a code point that Unicode sets aside as a noncharacter. |
| `inexact-number` | A number in JSON text is another number once it is held as a double and written again in its shortest form, or no double reaches it; or a whole number that is to be written is not one that a double holds exactly. |
| `negative-zero` | A number in JSON text is a negative zero. |
| `no-json-form` | A value that is to be written as JSON has no form in it. |

**Of two faults in one input** the one that is named is fixed only where a case of the vectors shows it.

The list is [`refusals.json`](./refusals.json), which ships in each package.

## Limits

No function sets a limit on the size of its input or on how deep it nests, and depth is read and written without
recursion. Time and memory grow in step with the length of what is read or written, and a little faster only where
the names of an object's members are sorted, to write its canonical text. A value that holds one part in several
places is written once for each place.

## The standards

| | Edition |
|---|---|
| SHA-256 | FIPS 180-4, August 2015 |
| JSON | RFC 8259, December 2017; and RFC 7493 (I-JSON), March 2015, for what is refused beyond its grammar |
| The canonical text | RFC 8785, June 2020, with its erratum 7920 on the negative zero |
| Base64 | RFC 4648, October 2006 |
| UTF-8 | RFC 3629, November 2003 |
| A double | IEEE 754-2019, binary64, a decimal being read to the nearest and to the even one of two |

Surrogates and noncharacters are the Unicode Standard's, which never changes either set.

## What will not change

From version 1.0.0, whatever the version's number:

- H is the SHA-256 of the bytes that are given.
- The forms in which H is written.
- A text that `readJson` takes is always taken, with the same value.
- The canonical text is that of RFC 8785 in its edition of June 2020.
- What each word of a refusal means.
- A published case of the vectors. It is never altered or removed, but for one that shows something refused, ignored
  or not known: a later version that takes it replaces the case, and its changelog names it.

## What may change

- A text that is refused today may be taken by a later version.
- New functions may come, and new words.
- The name of a function changes only with a new major version.

## The vectors

[`vectors/`](./vectors) holds cases for every function, in JSON, independent of any language, and says how a runner in
any language runs them. Both packages pass every case, and ship them.

## License

[Apache License 2.0](./LICENSE).
