// Makes this folder ready for a build: what the repository holds once, at its root, is copied here, so that the package
// ships it (the vectors, the words of a refusal, the changelog and the licence), and the last build is taken away, so that
// no file of it is left over. The copies are not committed.
import { cpSync, rmSync } from "node:fs";
import { join } from "node:path";

const here = import.meta.dirname;
rmSync(join(here, "dist"), { recursive: true, force: true });
for (const name of ["vectors", "refusals.json", "CHANGELOG.md", "LICENSE"]) {
  rmSync(join(here, name), { recursive: true, force: true });
  cpSync(join(here, "..", name), join(here, name), { recursive: true });
}
