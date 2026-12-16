"""Build hook: refuses the build if integraledger_lcp_core imports anything but the standard library and itself, or if
it uses a network call, a clock, a timer, a read of the environment, a file read or write, or randomness."""

import ast
import sys
from pathlib import Path

from hatchling.builders.hooks.plugin.interface import BuildHookInterface

# Each category: the qualified names that do it. A name covers every name beneath it.
FORBIDDEN = {
    "a network call": (
        "socket", "ssl", "socketserver", "asyncio", "urllib.request", "urllib.robotparser", "http.client",
        "http.server", "ftplib", "smtplib", "poplib", "imaplib", "xmlrpc.client", "xmlrpc.server",
        "requests", "httpx", "aiohttp", "urllib3",
    ),
    "a clock": (
        "time", "datetime.datetime.now", "datetime.datetime.utcnow", "datetime.datetime.today", "datetime.date.today",
        "uuid.uuid1",
    ),
    "a timer": ("time.sleep", "threading.Timer", "asyncio.sleep", "sched", "signal.alarm", "signal.setitimer"),
    "a read of the environment": (
        "os.environ", "os.environb", "os.getenv", "os.getenvb", "os.putenv", "os.unsetenv", "sys.argv", "sys.orig_argv",
    ),
}

IMPURE = {
    "a file read or write": (
        "builtins.open", "io.open", "io.FileIO", "os.open", "os.fdopen", "os.listdir", "os.scandir", "os.walk",
        "os.stat", "os.remove", "os.unlink", "os.rename", "os.replace", "os.mkdir", "os.makedirs", "os.rmdir",
        "pathlib.Path", "pathlib.PosixPath", "pathlib.WindowsPath", "shutil", "tempfile", "glob", "fileinput",
    ),
    "randomness": ("random", "secrets", "os.urandom", "os.getrandom", "uuid.uuid4"),
}

CATEGORIES = FORBIDDEN | IMPURE


def crossings(package: Path) -> list[str]:
    found = []
    for source in sorted(package.rglob("*.py")):
        for node in ast.walk(ast.parse(source.read_text(encoding="utf-8"), str(source))):
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom) and node.level == 0:
                names = [node.module or ""]
            else:
                continue
            for name in names:
                top = name.split(".")[0]
                if top != "integraledger_lcp_core" and top not in sys.stdlib_module_names:
                    found.append(f"{source.relative_to(package.parent)}:{node.lineno} imports {name}")
    return found


def uses(tree: ast.Module) -> list[tuple[int, str]]:
    """Every import and every name or attribute chain in the module, as a line and a qualified name. A name bound by
    no import is qualified as a builtin."""
    bound = {}
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                found.append((node.lineno, alias.name))
                if alias.asname:
                    bound[alias.asname] = alias.name
                else:
                    bound[alias.name.split(".")[0]] = alias.name.split(".")[0]
        elif isinstance(node, ast.ImportFrom):
            module = "." * node.level + (node.module or "")
            for alias in node.names:
                found.append((node.lineno, f"{module}.{alias.name}"))
                bound[alias.asname or alias.name] = f"{module}.{alias.name}"
    for node in ast.walk(tree):
        chain = []
        while isinstance(node, ast.Attribute):
            chain.insert(0, node.attr)
            node = node.value
        if isinstance(node, ast.Name) and chain:
            found.append((node.lineno, ".".join([bound.get(node.id, f"builtins.{node.id}"), *chain])))
        elif isinstance(node, ast.Name):
            found.append((node.lineno, bound.get(node.id, f"builtins.{node.id}")))
    return found


def category_of(name: str) -> tuple[str, str] | None:
    matches = [
        (len(forbidden), forbidden, category)
        for category, names in CATEGORIES.items()
        for forbidden in names
        if name == forbidden or name.startswith(forbidden + ".")
    ]
    return max(matches)[1:] if matches else None


def impurities(package: Path) -> list[str]:
    found = set()
    for source in sorted(package.rglob("*.py")):
        for line, name in uses(ast.parse(source.read_text(encoding="utf-8"), str(source))):
            match = category_of(name)
            if match is not None:
                found.add((str(source.relative_to(package.parent)), line, f"{match[0]}: {match[1]}"))
    return [f"{source}:{line} {what}" for source, line, what in sorted(found)]


class BoundaryHook(BuildHookInterface):
    def initialize(self, version, build_data):
        package = Path(self.root) / "src" / "integraledger_lcp_core"
        crossed = crossings(package)
        impure = impurities(package)
        sections = []
        if crossed:
            sections.append(
                "integraledger_lcp_core imports nothing outside the standard library:\n" + "\n".join(crossed)
            )
        if impure:
            sections.append(
                "integraledger_lcp_core uses no network, clock, timer, environment, file or randomness:\n"
                + "\n".join(impure)
            )
        if sections:
            raise RuntimeError("\n".join(sections))
