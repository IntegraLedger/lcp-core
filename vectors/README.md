# Vectors

Cases for every function of this package, independent of any language. Every language's package is checked against
these files, and an implementation in another language can be built from them and the
[page of the packages](https://github.com/IntegraLedger/lcp-core#readme).

## The files of cases

Each `.json` file in this folder is one JSON object, which a strict reader of JSON takes: `about`, what it covers;
`basis`, what its expected values rest on; and `cases`. A case has:

| Member | What it is |
|---|---|
| `name` | What it shows. No two cases of a file have one name |
| `function` | The function, by its name in TypeScript |
| `input` | The arguments, in their order |
| `output` | What the function gives; null where it gives nothing |
| `refusal` | In the place of `output`: the word of the refusal |

What JSON has no form for is written, wherever it stands, as an object of one member by one of these names. No case
holds a plain object of one member by such a name. The value of that member can itself be written so: long bytes are
`bytes` of a `repeat`.

| Written as | What it is |
|---|---|
| `{ "bytes": "<hex>" }` | Bytes, in lowercase hex. A string is text: a function that asks for bytes refuses it, and one that takes either reads each as what it is |
| `{ "repeat": [["<text>", <count>], …] }` | Text: each text as many times as its count says, one after the other |
| `{ "utf16": "<hex>" }` | Text by its UTF-16 code units, four hex digits each: it holds a lone surrogate or a noncharacter |
| `{ "double": "<hex>" }` | The IEEE 754 binary64 value of these 8 bytes, the first being the highest |
| `{ "whole": "<digits>" }` | A whole number in a type that holds any |
| `{ "members": [["<name>", <value>], …] }` | An object of these members, where a name is written as `utf16` |
| `{ "circular": true }` | A list whose one item is itself |
| `{ "foreign": true }` | A value of a kind that JSON does not have, whichever the language has: a function, a set, an object of a class |

## How a runner runs them

1. Read each file, and turn each `input` and `output` into the language's own values by the table above.
2. Call the function with the arguments. The case **holds** where it gives `output`, a number by its value and an
   object by its members in any order; or where it refuses with the word of `refusal`.
3. A case whose function or whose word the runner does not know is reported as **not run**, and does not fail: a later
   version can add both. The words are in [`refusals.json`](../refusals.json).
4. A case whose value the language cannot make is reported as not run too: one with `utf16` where text cannot hold a
   lone surrogate, one with `whole` where there is no such type, and one that gives text for bytes, or bytes for text,
   where the language does not tell the two apart.

An implementation may say that it passes the vectors of a version when every case of that version holds but for those
of point 4, and it names those.

From version 1.0.0 a published case is never altered or removed, but for one that shows something refused, ignored or
not known: a later version that takes it replaces the case, and its changelog names it.
