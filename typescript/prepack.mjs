// Copies the vectors and the changelog from the repository root into this folder, so that the package ships them.
// The root holds the one copy of each; the copies here are not committed.
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const here = import.meta.dirname;
const root = join(here, "..");
rmSync(join(here, "vectors"), { recursive: true, force: true });
mkdirSync(join(here, "vectors"));
for (const name of readdirSync(join(root, "vectors"))) {
  if (name.endsWith(".json") || name === "README.md") {
    copyFileSync(join(root, "vectors", name), join(here, "vectors", name));
  }
}
copyFileSync(join(root, "CHANGELOG.md"), join(here, "CHANGELOG.md"));
