# Contributing to lcp-core

Thank you for helping. This repository holds lcp-core, pure functions for the Legal Context Protocol:
`@integraledger/lcp-core` in [`typescript/`](./typescript), `integraledger-lcp-core` in [`python/`](./python), and what
both ship: the language-independent [`vectors/`](./vectors) and [`refusals.json`](./refusals.json). Bug reports, fixes
and clearer documentation are all welcome.

## Before you start

- **A bug:** open an issue with the smallest input that shows it, what you expected, and what the package returned.
- **A vulnerability:** do not open an issue. Report it privately; see [SECURITY.md](./SECURITY.md).
- **A change to what a function returns or refuses:** open an issue first. The vectors fix every function's behaviour
  in both languages, so a change to one is a change for every implementation that passes them.

## Setting up

You need Node.js `26.15.0` (see `.node-version`), pnpm `12.11.2`, and [uv](https://docs.astral.sh/uv/) with Python
3.12 or later.

```sh
git clone https://github.com/IntegraLedger/lcp-core.git
cd lcp-core
pnpm install --frozen-lockfile
```

The workspace installs with `minimumReleaseAge: 1440` (no package version younger than a day), `trustPolicy:
no-downgrade` and `strictDepBuilds: true`. Every devDependency is pinned to an exact version. The packages themselves
have no dependencies.

## Checking your change

Run these before you open a pull request:

```sh
pnpm -r run test
cd python
uvx mypy@2.5.0 --strict src
uv run --locked --python 3.12 python -W error -m unittest test_vectors
uv run --locked --python 3.15 python -W error -m unittest test_vectors
```

- `test` in `typescript/` builds the package and runs every case of every file in `vectors/` against it
  (`vectors.test.mjs`); `test_vectors.py` runs them for the Python package. Each also checks that every exported
  function has a case and is named on its package's page, and runs every example of its package's page and compares what
  it prints. In `typescript/` the last is `page.test.mjs`, and `refusal.test.mjs` checks the refusals and TypeScript's
  own values.
- The build in `typescript/` first runs `boundaries.mjs`, which refuses source that imports anything but its own files,
  or that names what the language has that answers differently from one call to the next. What a runtime adds to the
  language has no type there, but for `TextEncoder` and `TextDecoder`, and so does not compile. In Python a test,
  `Boundaries`, holds the source to a list of the modules that it may import and of the builtins that it may not name.
  Each is a list of names: the rule itself, under "Pure" below, is yours to keep.
- The build copies what the repository holds once, at its root, into `typescript/`, so that the npm package ships it:
  the vectors, `refusals.json`, the changelog and the licence. In `python/` the vectors and `refusals.json` are links
  to those at the root.

One more check runs in CI, and here if you have the four programs: every case of the vectors in Chrome, in Firefox,
in WebKit and in workerd, the runtime of Cloudflare Workers.

```sh
cd typescript
CHROME=… FIREFOX=… WEBKIT=… WORKERD=… node runtimes.mjs
```

## The rules the code follows

- **Both languages, one behaviour.** A change to a function is made in both packages, with the vectors that fix it, in
  the same pull request.
- **Pure.** No function reads the network, the clock, the environment or a file, keeps state, or uses randomness.
- **Hash the bytes delivered.** A file is hashed as the exact bytes given; nothing is parsed, re-serialised or
  canonicalised before hashing.
- **Refuse what could be read two ways.** A refusal carries one of the words of `refusals.json`, the same in both
  languages, and the vectors name the word for each case. A word keeps its one meaning.
- **A published case stays,** as [the page](./README.md#what-will-not-change) says it.
- **Every vector says what its expected value rests on.** Where one exists, that is a specification's example, a
  standard test value or an independent tool. Where none exists, it is the two languages' packages agreeing. A
  vector's `basis` says which.
- **Cite the protocol by section,** as `LCP §N`.
- **Comments say what the code does.**

## Commits and the Developer Certificate of Origin

Every commit is signed off under the [Developer Certificate of Origin 1.1](https://developercertificate.org). The
sign-off certifies that you wrote the change, or otherwise have the right to submit it under this project's license.
Add it with `git commit -s`, which appends:

```text
Signed-off-by: Your Name <you@example.com>
```

using the name and email of your git configuration. On every pull request and every push to `main`, CI reads every
commit in the history of the commit that it checks, and fails if a commit has no `Signed-off-by:` trailer, or if its
message contains, anywhere and in any case, one of the strings the commit-message step in `.github/workflows/ci.yml`
lists: `co-authored-by`, `generated with` (so "regenerated with" too) and a few product names. Name a human co-author
in the pull request's description, not in a `Co-authored-by:` trailer. Check your messages and sign off every commit
before you open a pull request. To sign off commits you already made, run `git rebase --signoff origin/main` and
force-push your branch.

## Pull requests

- Keep a pull request to one change, with a title that says what it does.
- Describe what changed and how you checked it: the commands and what they printed.
- Update the documentation and the vectors in the same pull request as the code they describe.

## For maintainers

### What CI checks

CI runs the commands under [Checking your change](#checking-your-change) and the rest of
`.github/workflows/ci.yml`, on every pull request, on every push to `main` and before every release. What each step
is for stands at the step. It packs the npm tarball, the wheel and the sdist, and runs the tests against them: the
cases in the four runtimes against the tarball, and the Python tests against the wheel.

A pull request is merged by a rebase, which keeps each commit's message as it was checked. A squash or a merge commit
has a message that GitHub writes, without a sign-off, and CI would fail on `main` from then on.

## Releases

Each release is the annotated tag `v<version>` on the commit on `main` that sets that version in both
`typescript/package.json` and `python/pyproject.toml`, made in this order:

1. A pull request sets the version in both manifests and adds the release's entry to
   [`CHANGELOG.md`](./CHANGELOG.md).
2. It is merged to `main`.
3. Each tool that a workflow names by its version or its address (Node.js, pnpm, uv, mypy, the browsers and workerd) is
   held to its published advisories. Dependabot tells of the actions alone.
4. Once CI has passed on that commit, a maintainer tags it with an annotated tag (`git tag -a v<version> -m v<version>
   <commit>`) and pushes the tag.
5. A maintainer dispatches the `release` workflow from the tag. Its first job fails unless the run's ref is the
   annotated tag of the version that both manifests name and the tag's commit is on `main`. CI then runs every check
   on that commit. Only then are the files that CI packed and tested published, and no others: the tarball is staged
   on npm, where a maintainer approves it, and then the sdist and the wheel are published to PyPI. Both are published
   by trusted publishing, with no token: the one in the environment `npm`, the other in the environment `pypi`.

The npm package carries the vectors, `refusals.json`, the changelog and the licence. The wheel carries the vectors
and `refusals.json`, and the sdist the changelog as well.

## Code of conduct

This project follows the [Contributor Covenant](./CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](./LICENSE).
