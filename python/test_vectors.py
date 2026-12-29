"""Holds the package to what its repository holds once for every language: every case of ../vectors, run as
../vectors/README.md says a runner does, and the files that the package ships. Then what the vectors cannot write, since
it is of Python's own values, and what README.md prints. Not part of the package.

From this folder: uv run python -m unittest test_vectors"""

import ast
import contextlib
import copy
import io
import json
import pickle
import re
import struct
import unittest
from decimal import Decimal
from importlib.resources import files
from pathlib import Path
from typing import get_args

import integraledger_lcp_core as core

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FILES = {path.name: json.loads(path.read_text("utf-8")) for path in sorted((ROOT / "vectors").glob("*.json"))}
WORDS = json.loads((ROOT / "refusals.json").read_text("utf-8"))["words"]


def circular():
    held = []
    held.append(held)
    return held


# What JSON has no form for: each is written as an object of one member, by one of these names.
WRITTEN = {
    "bytes": bytes.fromhex,
    "repeat": lambda parts: "".join(text * count for text, count in parts),
    "utf16": lambda digits: bytes.fromhex(digits).decode("utf-16-be", "surrogatepass"),
    "double": lambda digits: struct.unpack(">d", bytes.fromhex(digits))[0],
    "whole": lambda digits: int(Decimal(digits)),  # int() by itself reads no more than some thousand digits.
    "members": dict,
    "circular": lambda _: circular(),
    "foreign": lambda _: object(),
}


def read(value):
    """A value of a case, as the function takes or gives it."""
    if isinstance(value, list):
        return [read(item) for item in value]
    if not isinstance(value, dict):
        return value
    match list(value.items()):
        case [(name, held)] if name in WRITTEN:
            return WRITTEN[name](read(held))
    return {name: read(held) for name, held in value.items()}


def same(a, b):
    """Whether two values are one: numbers by their value, and any others of one type and the same member for member."""
    if type(a) in (int, float) and type(b) in (int, float):
        return a == b
    if type(a) is not type(b):
        return False
    if isinstance(a, list):
        return len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(same(a[name], b[name]) for name in a)
    return a == b


def named(function):
    """A function's name in this package, from its name in the vectors."""
    return re.sub(r"[A-Z]", r"_\g<0>", function).lower()


def run(case):
    """What came of a case: "holds"; "not run", and why; or "fails", and why."""
    function = getattr(core, named(case["function"]), None)
    if function is None:
        return "not run", f"no function {case['function']}"
    refusal, output = case.get("refusal"), case.get("output")
    if refusal is not None and refusal not in WORDS:
        return "not run", f"no word {refusal}"
    try:
        given = function(*read(case["input"]))
    except core.Refusal as refused:
        return ("holds", "") if refused.code == refusal else ("fails", f"refused as {refused!r}")
    except Exception as error:
        return "fails", f"raised a {type(error).__name__}, which is no refusal"
    return ("holds", "") if refusal is None and same(given, read(output)) else ("fails", "gave another answer")


class Vectors(unittest.TestCase):
    def test_every_case_holds_and_none_is_left_out(self):
        came = [(f"{file}: {case['name']}", *run(case)) for file, held in FILES.items() for case in held["cases"]]
        others = [each for each in came if each[1] != "holds"]
        print(f"\n{len(came) - len(others)} cases hold of {len(came)}, in {len(FILES)} files")
        for name, how, why in others:
            print(f"{how}: {name}: {why}")
        self.assertGreater(len(came), 0)
        self.assertEqual([name for name, _, _ in others], [])

    def test_every_function_has_a_case(self):
        covered = {named(case["function"]) for held in FILES.values() for case in held["cases"]}
        self.assertEqual(covered, {name for name in core.__all__ if name.islower()})

    def test_a_case_that_is_wrong_is_found_and_one_that_is_not_known_is_not_run(self):
        right = FILES["hash.json"]["cases"][0]
        asked = {name: right[name] for name in ("name", "function", "input")}
        one = {"name": "", "function": "readJson", "input": ["1"]}
        for case, how in [
            (right, "holds"),
            ({**asked, "output": {"bytes": "00"}}, "fails"),
            ({**asked, "output": right["output"]["bytes"]}, "fails"),
            ({**asked, "refusal": "wrong-type"}, "fails"),
            ({**asked, "refusal": "a-later-word"}, "not run"),
            ({**asked, "function": "aLaterFunction", "output": None}, "not run"),
            ({**one, "output": 1.0}, "holds"),
            ({**one, "output": True}, "fails"),
        ]:
            with self.subTest(case=case):
                self.assertEqual(run(case)[0], how)


class Shipped(unittest.TestCase):
    """What the package holds beside its code, found as whoever installs it finds it."""

    package = files("integraledger_lcp_core")

    def test_each_file_is_the_repositorys_one_copy(self):
        held = [path for path in (ROOT / "vectors").rglob("*") if path.is_file()]
        for path in [ROOT / "refusals.json", *held]:
            name = path.relative_to(ROOT).as_posix()
            with self.subTest(file=name):
                self.assertEqual(self.package.joinpath(name).read_bytes(), path.read_bytes())


class Boundaries(unittest.TestCase):
    """Every function needs nothing but its input. So the package's source imports only itself and these modules of the
    standard library, and names none of the builtins that reach a file, the console, or code that is made as it runs."""

    MODULES = {"base64", "binascii", "collections.abc", "decimal", "hashlib", "json", "math", "re", "typing"}
    BUILTINS = {"open", "input", "print", "exec", "eval", "compile", "breakpoint", "__import__"}

    def test_the_source_imports_and_names_nothing_else(self):
        for path in sorted((HERE / "src/integraledger_lcp_core").glob("*.py")):
            for node in ast.walk(ast.parse(path.read_text("utf-8"))):
                where = f"{path.name}:{getattr(node, 'lineno', 0)}"
                if isinstance(node, ast.Name):
                    self.assertNotIn(node.id, self.BUILTINS, where)
                elif isinstance(node, (ast.Import, ast.ImportFrom)):
                    named = [alias.name for alias in node.names] if isinstance(node, ast.Import) else [node.module]
                    for name in named:
                        own = node.col_offset == 0 and str(name).startswith("integraledger_lcp_core._")
                        self.assertTrue(own or name in self.MODULES, f"{where} imports {name}")


class Refusals(unittest.TestCase):
    def test_the_words_of_the_type_are_those_of_the_list(self):
        self.assertEqual(list(get_args(core.RefusalWord)), list(WORDS))

    def test_the_source_uses_each_word_and_refuses_by_no_other(self):
        source = "".join(path.read_text("utf-8") for path in sorted((HERE / "src/integraledger_lcp_core").glob("*.py")))
        for word in WORDS:
            with self.subTest(word=word):
                self.assertGreater(source.count(f'"{word}"'), 1)
        self.assertEqual(set(re.findall(r'\bRefusal\(\s*"([^"]+)"', source)) - set(WORDS), set())

    def test_a_refusal_that_is_copied_or_sent_to_another_process_is_the_same(self):
        refusal = core.Refusal("bad-form", "the message")
        for other in (refusal, copy.copy(refusal), pickle.loads(pickle.dumps(refusal))):
            self.assertEqual((type(other), other.code, str(other)), (core.Refusal, "bad-form", "the message"))

    def test_a_message_shows_no_more_than_40_characters_of_an_input(self):
        long = "9" * 1_000_000
        for function, *arguments in [
            (core.read_hash_hex, long),
            (core.read_hash_lcp_string, long),
            (core.read_json, long),
            (core.read_json, f'{{"{long}":1,"{long}":2}}'),
            (core.canonical_json, {long: ()}),
            (core.build_discovery_document, {"terms": "t", long: {long: ()}}),
        ]:
            with self.subTest(function=function.__name__), self.assertRaises(core.Refusal) as raised:
                function(*arguments)
            self.assertIn("…", str(raised.exception))
            self.assertNotIn("9" * 41, str(raised.exception))


class PythonsOwnValues(unittest.TestCase):
    """What the vectors cannot write."""

    def refused(self, word, function, *arguments):
        with self.assertRaises(core.Refusal) as raised:
            function(*arguments)
        self.assertEqual(raised.exception.code, word)

    def test_what_is_and_is_not_written_as_json(self):
        class Shown(float):
            def __repr__(self):
                return f"shown({float.__repr__(self)})"

        self.assertEqual(core.canonical_json([Shown(1.5), -Shown(1e21)]), "[1.5,-1e+21]")
        for value in ((), set(), b"", {1: "a"}):
            self.refused("no-json-form", core.canonical_json, value)

    def test_a_dict_that_makes_its_inner_objects_when_asked_is_written_the_same_each_time(self):
        class Made(dict):
            def __getitem__(self, name):
                held = dict.__getitem__(self, name)
                return Made(held) if type(held) is dict else held

        for _ in range(200):
            self.assertEqual(core.canonical_json(Made({"a": {"b": {"c": {"d": 1}}}})), '{"a":{"b":{"c":{"d":1}}}}')

    def test_bytes_of_another_type_are_not_bytes(self):
        for value in (bytearray(32), memoryview(bytes(32))):
            for function in (core.hash_atr, core.write_hash_hex, core.encode_base64, core.read_json):
                self.refused("wrong-type", function, value)

    def test_a_number_is_an_int_or_a_float_as_it_is_written(self):
        read = core.read_json("[5,5.00,-9007199254740991,9007199254740992]")
        self.assertEqual([type(number) for number in read], [int, float, int, float])

    def test_two_surrogates_that_stand_side_by_side_are_no_character(self):
        pair = "\ud83d" + "\ude00"
        self.refused("lone-surrogate", core.read_json, f'"{pair}"')
        self.refused("no-json-form", core.canonical_json, pair)

    def test_a_discovery_document_that_is_read_and_written_again_loses_nothing_however_deep(self):
        text = f'{{"contact":{{"fax":"1"}},"terms":"t","x":{"[" * 1999}{"]" * 1999}}}'
        self.assertEqual(core.build_discovery_document(core.read_discovery_document(text)), text)
        self.assertEqual(core.build_discovery_document(core.read_discovery_document(text.encode())), text)


class Page(unittest.TestCase):
    page = (HERE / "README.md").read_text("utf-8")

    def test_the_page_names_every_function(self):
        for name in filter(str.islower, core.__all__):
            self.assertIn(f"`{name}`", self.page)

    def test_every_example_prints_what_the_page_says(self):
        examples = re.findall(r"^```python\n(.*?)^```\n\n```text\n(.*?)^```$", self.page, re.DOTALL | re.MULTILINE)
        self.assertEqual(2 * len(examples), len(re.findall(r"^```(?:python|text)$", self.page, re.MULTILINE)))
        for number, (code, said) in enumerate(examples, 1):
            with self.subTest(example=number):
                printed = io.StringIO()
                with contextlib.redirect_stdout(printed):
                    exec(code, {})
                self.assertEqual(printed.getvalue(), said)
