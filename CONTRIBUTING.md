# Contributing to lcp-core

Thank you for helping. This repository holds LCP-Core, the pure core of the Legal Context Protocol:
`@integraledger/lcp-core` in [`typescript/`](./typescript), `integraledger-lcp-core` in [`python/`](./python), and the
language-independent vectors in [`vectors/`](./vectors). Bug reports, fixes and clearer documentation are all welcome.

## Before you start

- **A bug:** open an issue with the smallest input that shows it, what you expected, and what the package returned.
- **A vulnerability:** do not open an issue. Report it privately; see [SECURITY.md](./SECURITY.md).
- **A change to what a function returns or refuses:** open an issue first. The vectors fix every function's behaviour
  in both languages, so a change to one is a change for every implementation that passes them.

## Setting up

You need Node.js `26.13.1` (see `.node-version`), pnpm `12.11.2`, and [uv](https://docs.astral.sh/uv/) with Python
3.12 or later. CI and the publish workflows take Node.js as `node-v26.13.1-linux-x64.tar.xz` from `nodejs.org/dist`,
checked against the SHA-256 the workflow holds, and pnpm as two tarballs checked against their SHA-512.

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
pnpm -r --if-present run build
pnpm -r --if-present run typecheck
pnpm -r --if-present run test
cd python
uv build
uv run --locked --python 3.12 python -m unittest test_vectors
uv run --locked --python 3.14 python -m unittest test_vectors
```

- `build` in `typescript/` first runs `boundaries.mjs`, and `uv build` in `python/` runs the build hook
  `hatch_build.py`. Each refuses the build if the package's source imports anything but its own files and the
  language's standard library, or uses a network call, a clock, a timer, a read of the environment, a file read or
  write, or randomness.
- `test` in `typescript/` builds the package and runs every case of every file in `vectors/` against it
  (`vectors.test.mjs`); `test_vectors.py` does the same for the Python package. Each also checks that every exported
  function has a case, and that every case names a function the package exports.

## The rules the code follows

- **Both languages, one behaviour.** A change to a function is made in both packages, with the vectors that fix it, in
  the same pull request.
- **Pure.** No function reads the network, the clock, the environment or a file, keeps state, or uses randomness. The
  builds enforce it.
- **Hash the bytes delivered.** An ATR is hashed as the exact bytes given; nothing is parsed, re-serialised or
  canonicalised before hashing.
- **Refuse what could be read two ways.** A refusal carries one of the fixed words as its `code`, the same in both
  languages, and the vectors name the word for each case.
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

using the name and email of your git configuration. On every push to `main`, CI reads every commit in `main`'s history,
and fails if a commit has no `Signed-off-by:` trailer, or if its message contains, anywhere and in any case, one of the
strings the commit-message step in `.github/workflows/ci.yml` lists: `co-authored-by`, `generated with` (so
"regenerated with" too) and a few product names. Name a human co-author in the pull request's description, not in a
`Co-authored-by:` trailer. The check runs after the merge and cannot hold a commit back, so check your messages and
sign off every commit before you open a pull request. To sign off commits you already made, run
`git rebase --signoff origin/main` and force-push your branch.

## Pull requests

- Keep a pull request to one change, with a title that says what it does.
- Describe what changed and how you checked it: the commands and what they printed.
- Update the documentation and the vectors in the same pull request as the code they describe.

## For maintainers

### What CI checks

CI runs the commands under [Checking your change](#checking-your-change) and the rest of `.github/workflows/ci.yml` on
every push to `main`, when dispatched by hand, and from each publish workflow before it packs. Its other steps check:

- **Node.js:** every job that runs a step fetches the Node.js `.node-version` names, checked against one SHA-256, in one
  step, byte for byte the same in every job, before its first other step that runs. The `floor` job then fetches the
  Node.js `.node-version-floor` names, in one step of its own checked against one SHA-256 that adds nothing to `PATH`,
  and runs the TypeScript package's vectors on it; `engines.node` in `typescript/package.json` is `>=` that version.
  Every download in a workflow is `curl -fsSL --retry 5 --retry-all-errors -o "$RUNNER_TEMP/<file>" https://<address>`.
  No workflow uses `setup-node`, `continue-on-error`, `if:`, `container:`, `shell:` or a `PATH:` key, or writes
  `$GITHUB_ENV`, and only the Node.js and pnpm fetches write `$GITHUB_PATH`. Every workflow is written in YAML's plain
  block style.
- **The install policy:** `pnpm-workspace.yaml` sets `minimumReleaseAge: 1440`, `trustPolicy: no-downgrade` and
  `strictDepBuilds: true`, and before the install `pnpm config get` reads those three values, every override as an
  exact version, `trustPolicyExclude` unset, `autoInstallPeers` unset or `false`, and no `pnpmfile`,
  `globalPnpmfile` or `configDependencies`. Every package in the lockfile comes from the registry by its integrity.
  Every `.npmrc` git lists holds only comments, blank lines, `registry=https://registry.npmjs.org/` and
  `engine-strict=true`. Git lists no `.pnpmfile.cjs` or `.pnpmfile.mjs`. No workflow sets pnpm's settings.
- **One-way imports:** neither package nor the root `package.json` depends on or names another `@integraledger`
  package. The workspace package has a `build`, `typecheck` and `test` script that is not empty.

No workflow runs on `pull_request`, and no check is required before a merge, so CI reads a change once it is on
`main`.

## Releases

Each release is the annotated tag `v<version>` on the commit on `main` that sets that version in both
`typescript/package.json` and `python/pyproject.toml`, made in this order:

1. A pull request sets the version in both manifests and adds the release's entry to
   [`CHANGELOG.md`](./CHANGELOG.md).
2. It is merged to `main`.
3. A maintainer tags that commit with an annotated tag (`git tag -a v<version> -m v<version> <commit>`) and pushes
   the tag.
4. A maintainer dispatches the `publish` workflow and the `publish-pypi` workflow from the tag. The first job of each
   fails unless the run's ref is the annotated tag of the version its manifest names and the tag's commit is on
   `main`. CI then runs every check on that commit. Only then does `publish` pack the npm package and stage it on
   npm, where a maintainer approves it, and `publish-pypi` build the sdist and wheel and publish them to PyPI. Both
   publish by trusted publishing, with no token: `publish` in the environment `npm`, `publish-pypi` in the
   environment `pypi`.

The packed npm package and the Python distributions carry a copy of `vectors/`: `typescript/prepack.mjs` copies the
vectors and the changelog into `typescript/` when the package is packed, and the wheel takes them through
`python/vectors`, a link to the root's folder.

## Code of conduct

This project follows the [Contributor Covenant](./CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](./LICENSE).
