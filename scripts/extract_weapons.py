#!/usr/bin/env python3
"""Extract PAYDAY 2 ranged weapon stats, categories, names and icons.

Read-only over the local game files. Produces:
  - src/data/weaponIndex.ts   (frozen ids + concealment, used by codec/stats)
  - src/data/weapons.ts       (full dataset, imported lazily by the UI)
  - public/assets/weapons/<id>.webp

The Lua sources are evaluated with a small expression/statement interpreter
instead of regexes, so cloned weapons (`deep_clone`) and arithmetic fields
(`AMMO_MAX = CLIP_AMMO_MAX * NR_CLIPS_MAX`) keep the same values the game uses.

Run with Pillow available, e.g.:
  nix shell nixpkgs#python3Packages.pillow -c python3 scripts/extract_weapons.py
"""
from __future__ import annotations

import json
import math
import os
import re
import sys
from copy import deepcopy
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from extract_melee import (  # noqa: E402
    cyrillic_ratio,
    extract_texture,
    fmt_num,
    hash64,
    index_textures,
    load_etr_overrides,
    read_strings_groups,
    write_webp,
)

# --------------------------------------------------------------------------
# Tokenizer (wider than the melee subset: arithmetic, comparisons, concat)
# --------------------------------------------------------------------------
_TOKEN_RE = re.compile(
    r"""
    (?P<ws>[ \t\r\n]+)
  | (?P<comment>--[^\n]*)
  | (?P<str>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')
  | (?P<num>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)
  | (?P<id>[A-Za-z_][A-Za-z0-9_]*)
  | (?P<sym>[{}()\[\]=,.;:+\-*/%#<>~^|&])
    """,
    re.VERBOSE,
)

_ESCAPES = {
    "n": "\n",
    "t": "\t",
    "r": "\r",
    "\\": "\\",
    '"': '"',
    "'": "'",
    "a": "\a",
    "b": "\b",
    "f": "\f",
    "v": "\v",
}


def tokenize(src: str):
    tokens = []
    pos = 0
    for m in _TOKEN_RE.finditer(src):
        if m.start() != pos:
            raise SyntaxError(f"unexpected input at {pos}: {src[pos:pos + 60]!r}")
        pos = m.end()
        kind = m.lastgroup
        if kind in ("ws", "comment"):
            continue
        raw = m.group()
        if kind == "str":
            body = raw[1:-1]
            body = re.sub(r"\\(.)", lambda mm: _ESCAPES.get(mm.group(1), mm.group(1)), body)
            tokens.append(("str", body))
        elif kind == "num":
            tokens.append(("num", float(raw) if ("." in raw or "e" in raw.lower()) else int(raw)))
        elif kind == "id":
            tokens.append(("id", raw))
        else:
            tokens.append(("sym", raw))
    if pos != len(src):
        raise SyntaxError(f"trailing input at {pos}: {src[pos:pos + 60]!r}")
    return tokens


# --------------------------------------------------------------------------
# Tiny Lua evaluator for the tweak tables
# --------------------------------------------------------------------------
def array_values(value) -> list:
    """Iterate a Lua array-ish table the way `ipairs` does."""
    if isinstance(value, dict):
        return [value[key] for key in sorted(k for k in value if isinstance(k, int))]
    if isinstance(value, list):
        return list(value)
    return []


class LuaEval:
    def __init__(self, root: dict, record: set[str] | None = None):
        self.root = root
        self.env: dict[str, object] = {}
        self.record_names = set(record or ())
        self.functions: dict[str, tuple[int, int, list[str]]] = {}
        self.tokens: list = []

    # -- helpers -----------------------------------------------------------
    def get(self, table, key):
        if isinstance(table, dict):
            return table.get(key)
        return None

    def set(self, table, key, value):
        if isinstance(table, dict):
            table[key] = value

    @staticmethod
    def as_number(value):
        if isinstance(value, bool):
            return 1 if value else 0
        if isinstance(value, (int, float)):
            return value
        return None

    # -- expressions -------------------------------------------------------
    def parse_expr(self, tokens, i, min_prec=0):
        left, i = self.parse_unary(tokens, i)
        while i < len(tokens):
            op, width = self.peek_binop(tokens, i)
            if op is None:
                break
            prec = _PRECEDENCE[op]
            if prec < min_prec:
                break
            right, i = self.parse_expr(tokens, i + width, prec + (0 if op in ("..", "^") else 1))
            left = self.apply_binop(op, left, right)
        return left, i

    def peek_binop(self, tokens, i):
        t = tokens[i]
        if t[0] == "sym":
            s = t[1]
            if s in ("+", "-", "*", "/", "%", "^", "#"):
                return s, 1
            if s == "." and i + 1 < len(tokens) and tokens[i + 1] == ("sym", "."):
                return "..", 2
            if s in ("<", ">"):
                if i + 1 < len(tokens) and tokens[i + 1] == ("sym", "="):
                    return s + "=", 2
                return s, 1
            if s == "=" and i + 1 < len(tokens) and tokens[i + 1] == ("sym", "="):
                return "==", 2
            if s == "~" and i + 1 < len(tokens) and tokens[i + 1] == ("sym", "="):
                return "~=", 2
        elif t[0] == "id" and t[1] in ("and", "or"):
            return t[1], 1
        return None, 0

    def apply_binop(self, op, a, b):
        if op == "..":
            if a is None or b is None:
                return None
            return self.to_lua_string(a) + self.to_lua_string(b)
        if op in ("==", "~=", "<", ">", "<=", ">="):
            try:
                result = {
                    "==": a == b,
                    "~=": a != b,
                    "<": a < b,
                    ">": a > b,
                    "<=": a <= b,
                    ">=": a >= b,
                }[op]
            except TypeError:
                result = False
            return result
        if op == "and":
            return b if a else a
        if op == "or":
            return a if a else b
        x, y = self.as_number(a), self.as_number(b)
        if x is None or y is None:
            return None
        if op == "+":
            return x + y
        if op == "-":
            return x - y
        if op == "*":
            return x * y
        if op == "/":
            return x / y if y else None
        if op == "%":
            return x % y if y else None
        if op == "^":
            return x**y
        return None

    @staticmethod
    def to_lua_string(value):
        if value is None:
            return "nil"
        if isinstance(value, bool):
            return "true" if value else "false"
        if isinstance(value, float) and value == int(value):
            return str(int(value))
        return str(value)

    def parse_unary(self, tokens, i):
        t = tokens[i]
        if t == ("sym", "-"):
            value, i = self.parse_unary(tokens, i + 1)
            number = self.as_number(value)
            return (-number if number is not None else None), i
        if t == ("sym", "#"):
            value, i = self.parse_unary(tokens, i + 1)
            if isinstance(value, dict):
                numeric = [k for k in value if isinstance(k, int)]
                return (max(numeric) if numeric else 0), i
            if isinstance(value, list):
                return len(value), i
            if isinstance(value, str):
                return len(value), i
            return 0, i
        if t == ("id", "not"):
            value, i = self.parse_unary(tokens, i + 1)
            return (not value), i
        return self.parse_primary(tokens, i)

    def parse_primary(self, tokens, i):
        if tokens[i : i + 3] == [("sym", "."), ("sym", "."), ("sym", ".")]:
            # `...` varargs: not statically known.
            return None, i + 3
        kind, value = tokens[i]
        if kind in ("str", "num"):
            return value, i + 1
        if kind == "id":
            if value == "nil":
                return None, i + 1
            if value == "true":
                return True, i + 1
            if value == "false":
                return False, i + 1
            # path: id(.id|:id| [expr])*
            base = self.root if value == "self" else self.env.get(value)
            path = [value]
            i += 1
            while i < len(tokens):
                if tokens[i] == ("sym", ".") and i + 1 < len(tokens) and tokens[i + 1][0] == "id":
                    key = tokens[i + 1][1]
                    path.append(key)
                    base = self.get(base, key)
                    i += 2
                    continue
                if tokens[i] == ("sym", ":") and i + 1 < len(tokens) and tokens[i + 1][0] == "id":
                    # method call: consume the name, produce nil result
                    if i + 2 < len(tokens) and tokens[i + 2] == ("sym", "("):
                        _, i = self.parse_call_args(tokens, i + 2)
                        return None, i
                    i += 2
                    base = None
                    continue
                if tokens[i] == ("sym", "["):
                    key, i = self.parse_expr(tokens, i + 1)
                    if i < len(tokens) and tokens[i] == ("sym", "]"):
                        i += 1
                    base = self.get(base, key)
                    continue
                break
            if i < len(tokens) and tokens[i] == ("sym", "("):
                args, i = self.parse_call_args(tokens, i)
                return self.call_function(path, args), i
            return base, i
        if kind == "sym" and value == "(":
            inner, i = self.parse_expr(tokens, i + 1)
            if i < len(tokens) and tokens[i] == ("sym", ")"):
                i += 1
            return inner, i
        if kind == "sym" and value == "{":
            return self.parse_table(tokens, i)
        raise SyntaxError(f"unsupported value token {tokens[i]}")

    def parse_call_args(self, tokens, i):
        # tokens[i] == "("
        args = []
        i += 1
        while i < len(tokens) and tokens[i] != ("sym", ")"):
            arg, i = self.parse_expr(tokens, i)
            args.append(arg)
            if i < len(tokens) and tokens[i] == ("sym", ","):
                i += 1
                continue
            break
        if i < len(tokens) and tokens[i] == ("sym", ")"):
            i += 1
        return args, i

    def parse_table(self, tokens, i):
        table = {}
        arr = 1
        i += 1
        while i < len(tokens) and tokens[i] != ("sym", "}"):
            t = tokens[i]
            if t[0] == "id" and i + 1 < len(tokens) and tokens[i + 1] == ("sym", "="):
                key = t[1]
                value, i = self.parse_expr(tokens, i + 2)
                table[key] = value
            elif (
                t == ("sym", "[")
                and i + 1 < len(tokens)
                and tokens[i + 1][0] in ("str", "num")
                and tokens[i + 2] == ("sym", "]")
                and tokens[i + 3] == ("sym", "=")
            ):
                key = tokens[i + 1][1]
                value, i = self.parse_expr(tokens, i + 4)
                table[key] = value
            elif t == ("sym", "[") and i + 3 < len(tokens) and tokens[i + 2] == ("sym", "]"):
                key, i = self.parse_expr(tokens, i + 1)
                if i < len(tokens) and tokens[i] == ("sym", "]"):
                    i += 1
                if i < len(tokens) and tokens[i] == ("sym", "="):
                    value, i = self.parse_expr(tokens, i + 1)
                    if isinstance(key, (str, int)):
                        table[key] = value
            else:
                value, i = self.parse_expr(tokens, i)
                table[arr] = value
                arr += 1
            if i < len(tokens) and tokens[i] in (("sym", ","), ("sym", ";")):
                i += 1
        if i < len(tokens) and tokens[i] == ("sym", "}"):
            i += 1
        return table, i

    def call_function(self, path, args):
        name = ".".join(str(p) for p in path)
        if name in ("clone", "deep_clone"):
            return deepcopy(args[0]) if args else None
        if name == "math.clamp" and len(args) >= 3:
            x, lo, hi = (self.as_number(a) for a in args[:3])
            if None in (x, lo, hi):
                return None
            return max(lo, min(x, hi))
        if name == "math.max":
            values = [self.as_number(a) for a in args]
            values = [v for v in values if v is not None]
            return max(values) if values else None
        if name == "math.min":
            values = [self.as_number(a) for a in args]
            values = [v for v in values if v is not None]
            return min(values) if values else None
        if name == "math.floor":
            x = self.as_number(args[0]) if args else None
            return math.floor(x) if x is not None else None
        if name == "math.ceil":
            x = self.as_number(args[0]) if args else None
            return math.ceil(x) if x is not None else None
        if name == "math.abs":
            x = self.as_number(args[0]) if args else None
            return abs(x) if x is not None else None
        if name == "math.round":
            x = self.as_number(args[0]) if args else None
            return math.floor(x + 0.5) if x is not None else None
        if name == "math.random":
            return 0
        if name == "tostring":
            return self.to_lua_string(args[0] if args else None)
        if name == "tonumber":
            x = self.as_number(args[0]) if args else None
            return x
        if name == "table.insert" and args:
            table = args[0]
            if isinstance(table, dict):
                if len(args) >= 3 and isinstance(args[1], int):
                    table[args[1]] = args[2]
                else:
                    numeric = [k for k in table if isinstance(k, int)]
                    table[(max(numeric) if numeric else 0) + 1] = args[-1]
            elif isinstance(table, list):
                table.append(args[-1])
            return table
        if name == "table.remove" and args and isinstance(args[0], dict):
            table = args[0]
            numeric = [k for k in table if isinstance(k, int)]
            if numeric:
                last = max(numeric)
                table.pop(last, None)
            return None
        if name == "table.list_append" and len(args) >= 2 and isinstance(args[0], dict):
            table = args[0]
            numeric = [k for k in table if isinstance(k, int)]
            table[(max(numeric) if numeric else 0) + 1] = args[1]
            return table
        if name == "table.list_add":
            result: dict[int, object] = {}
            for arg in args:
                for value in array_values(arg):
                    result[len(result) + 1] = value
            return result
        if name == "table.map_append" and len(args) >= 2 and isinstance(args[0], dict):
            target = args[0]
            for arg in args[1:]:
                if isinstance(arg, dict):
                    for key, value in arg.items():
                        target[key] = value
            return target
        if name == "table.index_of" and len(args) >= 2 and isinstance(args[0], dict):
            for key in sorted(k for k in args[0] if isinstance(k, int)):
                if args[0][key] == args[1]:
                    return key - 1
            return -1
        if name == "table.contains" and len(args) >= 2 and isinstance(args[0], dict):
            return any(v == args[1] for v in args[0].values())
        if name == "string.gsub":
            return args[0] if args else None
        return None

    # -- statements --------------------------------------------------------
    def try_lvalue(self, tokens, i):
        start = i
        if tokens[i][0] != "id":
            return i, None
        name = tokens[i][1]
        node = self.root if name == "self" else self.env.get(name)
        i += 1
        path = [name]
        while i < len(tokens):
            if tokens[i] == ("sym", ".") and i + 1 < len(tokens) and tokens[i + 1][0] == "id":
                key = tokens[i + 1][1]
                path.append(key)
                if node is None:
                    i += 2
                    continue
                if not isinstance(node, dict):
                    return i, None
                child = node.get(key)
                if child is None and i + 2 < len(tokens) and tokens[i + 2] == ("sym", "="):
                    child = {}
                    node[key] = child
                node = child
                i += 2
                continue
            if tokens[i] == ("sym", "["):
                key, i = self.parse_expr(tokens, i + 1)
                if i < len(tokens) and tokens[i] == ("sym", "]"):
                    i += 1
                if key is None or node is None or not isinstance(node, dict) or not isinstance(key, (str, int)):
                    return i, None
                path.append(key)
                child = node.get(key)
                if child is None and i < len(tokens) and tokens[i] == ("sym", "="):
                    child = {}
                    node[key] = child
                node = child
                continue
            break
        if node is None:
            return i, None
        # resolve parent for assignment
        if len(path) == 1:
            parent = self.env
            key = path[0]
        else:
            parent = self.root if path[0] == "self" else self.env.get(path[0])
            for part in path[1:-1]:
                if not isinstance(parent, dict):
                    return i, None
                parent = parent.get(part)
            key = path[-1]
        if not isinstance(parent, dict):
            return i, None
        return i, (parent, key)

    def parse_local(self, tokens, i):
        i += 1
        names = []
        while i < len(tokens) and tokens[i][0] == "id":
            names.append(tokens[i][1])
            i += 1
            if i < len(tokens) and tokens[i] == ("sym", ","):
                i += 1
                continue
            break
        values = []
        if i < len(tokens) and tokens[i] == ("sym", "="):
            i += 1
            while i < len(tokens):
                value, i = self.parse_expr(tokens, i)
                values.append(value)
                if i < len(tokens) and tokens[i] == ("sym", ","):
                    i += 1
                    continue
                break
        for index, name in enumerate(names):
            self.env[name] = values[index] if index < len(values) else None
        return i

    _BLOCK_STARTS = {
        ("id", "function"),
        ("id", "if"),
        ("id", "for"),
        ("id", "while"),
    }

    def find_block_end(self, tokens, i):
        depth = 1
        while i < len(tokens):
            token = tokens[i]
            if token in self._BLOCK_STARTS:
                depth += 1
            elif token == ("id", "end"):
                depth -= 1
                if depth == 0:
                    return i
            i += 1
        return len(tokens)

    def _loop_values(self, tokens, i):
        """Parse `ipairs(expr)`, `pairs(expr)` or a bare table expression."""
        mode = "pairs"
        if tokens[i][0] == "id" and tokens[i][1] in ("ipairs", "pairs"):
            mode = tokens[i][1]
            i += 1
            if i < len(tokens) and tokens[i] == ("sym", "("):
                value, i = self.parse_expr(tokens, i + 1)
                if i < len(tokens) and tokens[i] == ("sym", ")"):
                    i += 1
            else:
                value = None
        else:
            value, i = self.parse_expr(tokens, i)
        if mode == "ipairs":
            entries = list(enumerate(array_values(value), start=1))
        elif isinstance(value, dict):
            entries = [(key, value[key]) for key in sorted(value, key=lambda k: (str(type(k)), k))]
        elif isinstance(value, list):
            entries = list(enumerate(value, start=1))
        else:
            entries = []
        return entries, i

    def run_for(self, tokens, i):
        i += 1
        if i + 1 < len(tokens) and tokens[i][0] == "id" and tokens[i + 1] == ("sym", "="):
            name = tokens[i][1]
            start, i = self.parse_expr(tokens, i + 2)
            if i < len(tokens) and tokens[i] == ("sym", ","):
                i += 1
            stop, i = self.parse_expr(tokens, i)
            step = 1
            if i < len(tokens) and tokens[i] == ("sym", ","):
                step, i = self.parse_expr(tokens, i + 1)
            if i < len(tokens) and tokens[i] == ("id", "do"):
                i += 1
            body_end = self.find_block_end(tokens, i)
            first = self.as_number(start)
            last = self.as_number(stop)
            increment = self.as_number(step) or 1
            if first is not None and last is not None and increment:
                value = first
                guard = 0
                condition = (lambda v: v <= last) if increment > 0 else (lambda v: v >= last)
                while condition(value) and guard < 4096:
                    self.env[name] = value
                    self.run(tokens[i:body_end])
                    value += increment
                    guard += 1
            self.env.pop(name, None)
            return body_end + 1

        names = []
        while i < len(tokens) and tokens[i][0] == "id":
            names.append(tokens[i][1])
            i += 1
            if i < len(tokens) and tokens[i] == ("sym", ","):
                i += 1
                continue
            break
        if i < len(tokens) and tokens[i] == ("id", "in"):
            i += 1
        entries, i = self._loop_values(tokens, i)
        if i < len(tokens) and tokens[i] == ("id", "do"):
            i += 1
        body_end = self.find_block_end(tokens, i)
        for entry in entries:
            for position, name in enumerate(names):
                self.env[name] = entry[position] if position < len(entry) else None
            self.run(tokens[i:body_end])
        for name in names:
            self.env.pop(name, None)
        return body_end + 1

    def run_if(self, tokens, i):
        i += 1
        condition, i = self.parse_expr(tokens, i)
        if i < len(tokens) and tokens[i] == ("id", "then"):
            i += 1
        branches = []
        branch_condition = condition
        branch_start = i
        depth = 1
        j = i
        while j < len(tokens):
            token = tokens[j]
            if token in self._BLOCK_STARTS:
                depth += 1
            elif token == ("id", "end"):
                depth -= 1
                if depth == 0:
                    branches.append((branch_condition, branch_start, j))
                    for test, start, stop in branches:
                        if test:
                            self.run(tokens[start:stop])
                            break
                    return j + 1
            elif depth == 1 and token == ("id", "elseif"):
                branches.append((branch_condition, branch_start, j))
                branch_condition, j = self.parse_expr(tokens, j + 1)
                if j < len(tokens) and tokens[j] == ("id", "then"):
                    j += 1
                branch_start = j
                continue
            elif depth == 1 and token == ("id", "else"):
                branches.append((branch_condition, branch_start, j))
                branch_condition = True
                branch_start = j + 1
                j += 1
                continue
            j += 1
        return len(tokens)

    def run_while(self, tokens, i):
        i += 1
        condition_start = i
        depth = 1
        j = i
        while j < len(tokens):
            token = tokens[j]
            if token in self._BLOCK_STARTS:
                depth += 1
            elif token == ("id", "end"):
                depth -= 1
                if depth == 0:
                    body_start = j
                    # Locate the `do` that closes the condition.
                    k = condition_start
                    inner = 0
                    while k < j:
                        if tokens[k] in self._BLOCK_STARTS:
                            inner += 1
                        elif tokens[k] == ("id", "end"):
                            inner -= 1
                        elif tokens[k] == ("id", "do") and inner == 0:
                            body_start = k + 1
                            break
                        k += 1
                    guard = 0
                    while guard < 64:
                        condition, end = self.parse_expr(tokens, condition_start)
                        if not condition:
                            break
                        self.run(tokens[body_start:j])
                        guard += 1
                    return j + 1
            j += 1
        return len(tokens)

    def skip_function_header(self, tokens, i):
        i += 1
        while i < len(tokens) and tokens[i] != ("sym", "("):
            if tokens[i] == ("id", "end"):
                return i
            i += 1
        depth = 0
        while i < len(tokens):
            if tokens[i] == ("sym", "("):
                depth += 1
            elif tokens[i] == ("sym", ")"):
                depth -= 1
                if depth == 0:
                    return i + 1
            i += 1
        return i

    def record_function(self, tokens, i):
        start = i
        i += 1
        path = []
        while i < len(tokens) and tokens[i][0] == "id":
            path.append(tokens[i][1])
            i += 1
            if i < len(tokens) and tokens[i] in (("sym", "."), ("sym", ":")):
                i += 1
                continue
            break
        name = path[-1] if path else None
        if name not in self.record_names:
            return self.skip_function_header(tokens, start)
        params = []
        if i < len(tokens) and tokens[i] == ("sym", "("):
            i += 1
            while i < len(tokens) and tokens[i] != ("sym", ")"):
                if tokens[i][0] == "id":
                    params.append(tokens[i][1])
                i += 1
            if i < len(tokens):
                i += 1
        body_end = self.find_block_end(tokens, i)
        self.functions[name] = (i, body_end, params)
        return i

    def replay(self, name: str, args: tuple = ()) -> bool:
        entry = self.functions.get(name)
        if entry is None:
            return False
        start, end, params = entry
        saved = {param: self.env.get(param) for param in params}
        for param, value in zip(params, args):
            self.env[param] = value
        self.run(self.tokens[start:end])
        for param, value in saved.items():
            if value is None:
                self.env.pop(param, None)
            else:
                self.env[param] = value
        return True

    def run(self, tokens):
        if not self.tokens:
            self.tokens = tokens
        i = 0
        while i < len(tokens):
            token = tokens[i]
            if token == ("id", "function"):
                if self.record_names:
                    i = self.record_function(tokens, i)
                else:
                    i = self.skip_function_header(tokens, i)
                continue
            if token == ("id", "for"):
                i = self.run_for(tokens, i)
                continue
            if token == ("id", "if"):
                i = self.run_if(tokens, i)
                continue
            if token == ("id", "while"):
                i = self.run_while(tokens, i)
                continue
            if token == ("id", "local"):
                i = self.parse_local(tokens, i)
                continue
            if token[0] == "id":
                j, target = self.try_lvalue(tokens, i)
                if (
                    target is not None
                    and j < len(tokens)
                    and tokens[j] == ("sym", "=")
                    and not (j + 1 < len(tokens) and tokens[j + 1] == ("sym", "="))
                ):
                    value, new_i = self.parse_expr(tokens, j + 1)
                    parent, key = target
                    parent[key] = value
                    i = new_i
                    continue
                if j < len(tokens) and tokens[j] == ("sym", "(") and tokens[i] != ("id", "if"):
                    _, i = self.parse_expr(tokens, i)
                    continue
            i += 1
        return self.root


_PRECEDENCE = {
    "or": 1,
    "and": 2,
    "==": 3,
    "~=": 3,
    "<": 3,
    ">": 3,
    "<=": 3,
    ">=": 3,
    "..": 4,
    "+": 5,
    "-": 5,
    "*": 6,
    "/": 6,
    "%": 6,
    "^": 8,
}


def eval_file(path: str, root: dict | None = None, replay: list[tuple[str, tuple]] | None = None) -> dict:
    src = Path(path).read_text(encoding="utf-8")
    names = {name for name, _ in (replay or ())}
    evaluator = LuaEval(root if root is not None else {}, record=names)
    result = evaluator.run(tokenize(src))
    for name, args in replay or ():
        if not evaluator.replay(name, args):
            print(f"WARNING: replay target missing: {name}")
    return result


# --------------------------------------------------------------------------
# Stat helpers (mirror WeaponDescription._get_base_stats)
# --------------------------------------------------------------------------
def table_index(table, index):
    if not isinstance(table, dict) or not isinstance(index, (int, float)):
        return None
    return table.get(int(index))


def stat_index(value, table, default=1):
    if not isinstance(value, (int, float)):
        return default
    numeric = [k for k in table if isinstance(k, int)] if isinstance(table, dict) else []
    if not numeric:
        return default
    return int(max(1, min(int(round(value)), max(numeric))))


def base_stat(raw, table, *, offset=False, revert=False, percent=False, index=False):
    if not isinstance(table, dict):
        return None
    count = max((k for k in table if isinstance(k, int)), default=0)
    if count == 0:
        return None
    idx = stat_index(raw, table)
    value = table.get(idx)
    if value is None:
        return None
    if index:
        value = idx
    else:
        value = float(value) * 10.0
    first = table.get(1)
    last = table.get(count)
    if first is None or last is None:
        return value
    low = min(float(first), float(last)) * 10.0
    if offset:
        value -= low
    if revert:
        high = max(float(first), float(last)) * 10.0
        if offset:
            high -= low
        value = high - value
    if percent:
        high = (count if index else max(float(first), float(last)) * 10.0)
        if offset:
            high -= low
        if high:
            value = value / high * 100.0
    return value


def reload_seconds(tweak):
    timers = tweak.get("timers") if isinstance(tweak, dict) else None
    if not isinstance(timers, dict):
        return None
    if isinstance(timers.get("reload_empty"), (int, float)):
        return float(timers["reload_empty"])
    clip = tweak.get("CLIP_AMMO_MAX")
    if not isinstance(clip, (int, float)):
        return None
    if isinstance(timers.get("shotgun_reload_shell"), (int, float)):
        empty = float(timers["shotgun_reload_shell"]) * clip
        for key in ("shotgun_reload_first_shell_offset", "shotgun_reload_enter", "shotgun_reload_exit_empty"):
            empty += float(timers.get(key, 0) or 0)
        return empty
    shell = timers.get("shotgun_reload") if isinstance(timers.get("shotgun_reload"), dict) else None
    if shell:
        empty = float(shell.get("reload_shell", timers.get("shotgun_reload_shell", 0)) or 0) * clip
        for key in ("reload_first_shell_offset", "reload_enter", "reload_exit_empty"):
            empty += float(shell.get(key, timers.get("shotgun_reload_" + key.replace("reload_", "", 1), 0)) or 0)
        return empty
    return None


def compute_stats(tweak, stats_tables):
    stats = tweak.get("stats")
    if not isinstance(stats, dict) or not isinstance(stats_tables, dict):
        return None
    table = lambda name: stats_tables.get(name)  # noqa: E731
    modifiers = tweak.get("stats_modifiers") if isinstance(tweak.get("stats_modifiers"), dict) else {}
    mod = lambda name: modifiers.get(name, 1) if isinstance(modifiers.get(name, 1), (int, float)) else 1  # noqa: E731

    damage = base_stat(stats.get("damage"), table("damage"))
    if damage is not None:
        damage *= mod("damage")

    accuracy = base_stat(stats.get("spread"), table("spread"), offset=True, revert=True, percent=True)
    stability = base_stat(stats.get("recoil"), table("recoil"), offset=True, revert=True, percent=True)
    threat = base_stat(stats.get("suppression"), table("suppression"), offset=True)
    concealment = base_stat(stats.get("concealment"), table("concealment"), index=True)
    if concealment is not None:
        concealment *= mod("concealment")

    fire_rate = None
    fire_data = tweak.get("fire_mode_data")
    if isinstance(fire_data, dict) and isinstance(fire_data.get("fire_rate"), (int, float)):
        rate = float(fire_data["fire_rate"])
        if rate > 0:
            fire_rate = 60.0 / rate
    if fire_rate is None:
        auto = tweak.get("auto")
        if isinstance(auto, dict) and isinstance(auto.get("fire_rate"), (int, float)) and auto["fire_rate"] > 0:
            fire_rate = 60.0 / float(auto["fire_rate"])

    clip = tweak.get("CLIP_AMMO_MAX")
    ammo = tweak.get("AMMO_MAX")
    if not isinstance(ammo, (int, float)) and isinstance(clip, (int, float)):
        clips = tweak.get("NR_CLIPS_MAX")
        if isinstance(clips, (int, float)):
            ammo = clip * clips

    result = {
        "magazine": int(round(clip)) if isinstance(clip, (int, float)) else None,
        "totalAmmo": int(round(ammo)) if isinstance(ammo, (int, float)) else None,
        "rof": int(round(fire_rate)) if fire_rate is not None else None,
        "damage": round(damage, 4) if damage is not None else None,
        "accuracy": round(accuracy, 4) if accuracy is not None else None,
        "stability": round(stability, 4) if stability is not None else None,
        "concealment": round(concealment, 4) if concealment is not None else None,
        "threat": round(threat, 4) if threat is not None else None,
        "reload": round(reload_seconds(tweak), 4) if reload_seconds(tweak) is not None else None,
    }
    return result


# --------------------------------------------------------------------------
# Extraction
# --------------------------------------------------------------------------
SLOT_BY_SELECTION = {1: "secondary", 2: "primary"}
SLOT_ORDER = {"primary": 0, "secondary": 1}


def load_buy_categories(gui_root):
    aliases = {
        str(k): str(v)
        for k, v in (gui_root.get("buy_weapon_category_aliases") or {}).items()
        if isinstance(k, str) and isinstance(v, str)
    }
    raw = gui_root.get("buy_weapon_categories") or {}
    tabs: dict[str, list[dict]] = {"primary": [], "secondary": []}
    for slot_key, slot in (("primaries", "primary"), ("secondaries", "secondary")):
        entries = raw.get(slot_key) or {}
        numeric = sorted(k for k in entries if isinstance(k, int))
        for entry in (entries.get(k) for k in numeric):
            if not isinstance(entry, dict):
                continue
            cats = [entry[k] for k in sorted(k for k in entry if isinstance(k, int))]
            mapped = [aliases.get(str(c), str(c)) for c in cats]
            tabs[slot].append({"key": "_".join(mapped), "categories": mapped})
    return aliases, tabs


def match_category(tabs, aliases, weapon_categories):
    mapped = [aliases.get(c, c) for c in weapon_categories if isinstance(c, str)]
    wanted = sorted(mapped)
    # Tabs may be broader than the weapon's full category list (e.g. akimbo
    # revolvers carry the extra "revolver" tag), so accept a subset match and
    # prefer the most specific tab.
    subsets = [tab for tab in tabs if set(tab["categories"]).issubset(wanted)]
    if subsets:
        return max(subsets, key=lambda tab: len(tab["categories"]))["key"]
    for tab in tabs:
        if sorted(tab["categories"]) == wanted:
            return tab["key"]
    for tab in tabs:
        if mapped and tab["categories"] == [mapped[0]]:
            return tab["key"]
    return mapped[0] if mapped else "wpn_special"


# DLC packs that were delisted from the storefronts (licensing), keyed by the
# value used in `upgradestweakdata.definitions[].dlc`. Ownership is still
# honoured in-game, but the pack cannot be bought anymore.
LEGACY_DLC_KEYS = {
    # Scarface Character Pack (the heist/mansion are separate products).
    # `friend` is deliberately absent: the Commando 101 is still sold as a
    # regular paid DLC, unlike the delisted Scarface character pack.
    "chico",
    # John Wick Character Pack / Weapon Pack / Heists
    "john_wick_character",
    "pim",
    "spa",
    # Point Break Heists
    "berry",
    # Jimmy Character Pack
    "coco",
    # Hardcore Henry Heists
    "mad",
    # Reservoir Dogs Heist
    "rvd",
}


def build_dlc_index(paths: list[Path]) -> dict:
    """Merge generated + authored DLCTweakData tables.

    The authored file calls `init_generated()` which the mini interpreter
    cannot follow, so both tables are evaluated separately.
    """
    index: dict = {}
    for path in paths:
        if path.exists():
            index.update(eval_file(str(path)))
    return index


def dlc_flags(dlc_index: dict, dlc_key: str | None) -> tuple[bool, bool]:
    """Return `(legacy, free)` for an upgrade definition's DLC key.

    A key matches a DLCTweakData entry either by entry name or by the
    `content.loot_global_value` used by the loot crates. `free = true`
    entries (community bundles, starter packs) do not require an entitlement,
    so their weapons must not show a paid-DLC badge. Delisted packs win over
    everything else.
    """
    if not dlc_key:
        return False, True
    entries = []
    direct = dlc_index.get(dlc_key)
    if isinstance(direct, dict):
        entries.append(direct)
    for value in dlc_index.values():
        if not isinstance(value, dict):
            continue
        content = value.get("content")
        if isinstance(content, dict) and content.get("loot_global_value") == dlc_key:
            entries.append(value)
    free = any(entry.get("free") is True for entry in entries)
    legacy = dlc_key in LEGACY_DLC_KEYS
    return legacy, free and not legacy


def main() -> int:
    root_dir = Path(__file__).resolve().parent.parent
    lua_dir = Path(
        os.environ.get("PD2_LUA_DIR", "~/pd2-lua/pd2-lua")
    ).expanduser()
    game_dir = Path(
        os.environ.get("PD2_GAME_DIR", "~/.local/share/Steam/steamapps/common/PAYDAY 2")
    ).expanduser()
    assets_dir = Path(os.environ.get("PD2_ASSETS", game_dir / "assets"))
    etr_path = Path(
        os.environ.get(
            "PD2_ETR",
            game_dir / "mods/ExtendedRussianTranslation/lua/WeaponAndEquipment.lua",
        )
    )

    weapon_lua = lua_dir / "lib/tweak_data/weapontweakdata.lua"
    upgrade_lua = lua_dir / "lib/tweak_data/upgradestweakdata.lua"
    gui_lua = lua_dir / "lib/tweak_data/guitweakdata.lua"
    dlc_luas = [
        lua_dir / "lib/tweak_data/generateddlctweakdata.lua",
        lua_dir / "lib/tweak_data/dlctweakdata.lua",
    ]

    print(f"evaluating {weapon_lua.name} …")
    weapon_root = eval_file(str(weapon_lua))
    print(f"evaluating {upgrade_lua.name} …")
    upgrade_root = eval_file(str(upgrade_lua))
    print(f"evaluating {gui_lua.name} …")
    gui_root = eval_file(str(gui_lua))
    print("evaluating DLC tweak data …")
    dlc_index = build_dlc_index(dlc_luas)
    free_dlc_keys = {
        key for key in dlc_index if isinstance(dlc_index[key], dict) and dlc_index[key].get("free")
    }
    print(f"DLC entries: {len(dlc_index)}; free packs: {len(free_dlc_keys)}")

    aliases, tabs = load_buy_categories(gui_root)
    print(
        "tabs: "
        + ", ".join(f"{slot}={len(items)}" for slot, items in tabs.items())
    )

    # Buyable weapon ids: definitions with category="weapon" whose weapon_id
    # exists in the weapon tweak data and has a player selection index.
    definitions = (upgrade_root.get("definitions") or {})
    by_weapon: dict[str, list[dict]] = {}
    for def_id, data in definitions.items():
        if not isinstance(data, dict) or data.get("category") != "weapon":
            continue
        weapon_id = data.get("weapon_id")
        if not isinstance(weapon_id, str) or not weapon_id:
            continue
        by_weapon.setdefault(weapon_id, []).append({"id": def_id, **data})
    print(f"weapon definitions: {len(by_weapon)} unique weapon ids")

    weapons_raw: dict[str, dict] = {}
    for weapon_id, entries in by_weapon.items():
        tweak = weapon_root.get(weapon_id)
        if not isinstance(tweak, dict):
            continue
        use_data = tweak.get("use_data")
        selection = use_data.get("selection_index") if isinstance(use_data, dict) else None
        slot = SLOT_BY_SELECTION.get(selection if isinstance(selection, int) else -1)
        if not slot:
            continue
        weapons_raw[weapon_id] = {
            "tweak": tweak,
            "entries": entries,
            "slot": slot,
        }
    print(f"player weapons with selection_index 1/2: {len(weapons_raw)}")

    skipped = sorted(set(by_weapon) - set(weapons_raw))
    if skipped:
        print(f"skipped ids ({len(skipped)}): {skipped}")

    # Localization keys: names, descriptions and category labels.
    stats_tables = weapon_root.get("stats") if isinstance(weapon_root.get("stats"), dict) else {}
    name_ids: dict[str, str] = {}
    desc_ids: dict[str, str] = {}
    for weapon_id, record in weapons_raw.items():
        tweak = record["tweak"]
        name_id = tweak.get("name_id")
        if not isinstance(name_id, str) or not name_id:
            name_id = f"bm_w_{weapon_id}"
        name_ids[weapon_id] = name_id
        desc_id = tweak.get("desc_id")
        if isinstance(desc_id, str) and desc_id:
            desc_ids[weapon_id] = desc_id
        else:
            desc_ids[weapon_id] = f"{name_id}_desc"

    category_keys = sorted({tab["key"] for items in tabs.values() for tab in items})
    category_keys += sorted(set(aliases.values()) - set(category_keys))
    needed_hashes = {hash64(key) for key in name_ids.values()}
    needed_hashes.update(hash64(key) for key in desc_ids.values())
    needed_hashes.update(hash64(f"menu_{key}") for key in category_keys)

    groups = read_strings_groups(str(assets_dir), needed_hashes)
    print(f"strings groups: {len(groups)} (crate, ext) pairs")

    loc: dict[int, dict[str, str]] = {}
    for entries in groups.values():
        if not entries:
            continue
        for h, text in entries[0].items():
            loc.setdefault(h, {}).setdefault("en", text)
        scores = [
            sum(1 for text in values.values() if cyrillic_ratio(text) > 0.20)
            for values in entries
        ]
        ru_index = max(range(len(entries)), key=lambda idx: scores[idx])
        for h, text in entries[ru_index].items():
            if text:
                loc.setdefault(h, {})["ru"] = text
        for values in entries:
            for h, text in values.items():
                if cyrillic_ratio(text) > 0.20:
                    loc.setdefault(h, {})["ru"] = text

    etr = load_etr_overrides(str(etr_path))
    if etr:
        print(f"ETR overrides loaded: {len(etr)}")

    def localized(key: str) -> dict[str, str]:
        entry = loc.get(hash64(key), {})
        en = (entry.get("en") or "").strip()
        ru = (entry.get("ru") or "").strip()
        if key in etr:
            ru = etr[key].strip()
        if not ru:
            ru = en
        return {"en": en, "ru": ru}

    # Build records.
    records = []
    missing_stats = []
    missing_icons_ids = []
    category_order = {
        (slot, index): key
        for slot, items in tabs.items()
        for index, tab in enumerate(items)
        for key in [tab["key"]]
    }
    category_rank = {
        key: (SLOT_ORDER[slot], index)
        for (slot, index), key in category_order.items()
    }

    for weapon_id, record in weapons_raw.items():
        tweak = record["tweak"]
        slot = record["slot"]
        stats = compute_stats(tweak, stats_tables)
        if stats is None:
            missing_stats.append(weapon_id)
            continue
        categories = [
            str(c) for c in (tweak.get("categories") or {}).values()
        ] if isinstance(tweak.get("categories"), dict) else []
        category = match_category(tabs[slot], aliases, categories)
        entry = record["entries"][0]
        dlc = entry.get("dlc") if isinstance(entry.get("dlc"), str) else None
        legacy, free = dlc_flags(dlc_index, dlc)
        description = localized(desc_ids[weapon_id])
        records.append(
            {
                "id": weapon_id,
                "slot": slot,
                "category": category,
                "categories": categories,
                "nameId": name_ids[weapon_id],
                "descId": desc_ids[weapon_id],
                "name": localized(name_ids[weapon_id]),
                "description": description,
                "dlc": dlc,
                "free": free,
                "legacy": legacy,
                "factoryId": entry.get("factory_id") if isinstance(entry.get("factory_id"), str) else None,
                "parentId": tweak.get("parent_weapon_id") if isinstance(tweak.get("parent_weapon_id"), str) else None,
                "stats": stats,
                "image": f"/assets/weapons/{weapon_id}.webp",
            }
        )

    records.sort(
        key=lambda r: (
            SLOT_ORDER[r["slot"]],
            category_rank.get(r["category"], (99, 99)),
            r["name"]["en"].lower(),
            r["id"],
        )
    )

    category_labels = {key: localized(f"menu_{key}") for key in category_keys}

    # Icons: bundle folder + texture_name fallback, base catalog fallback.
    candidates: dict[int, tuple[str, bool]] = {}
    per_id: dict[str, list[str]] = {}
    for record in records:
        weapon_id = record["id"]
        tweak = weapons_raw[weapon_id]["tweak"]
        bundle = tweak.get("texture_bundle_folder")
        texture = tweak.get("texture_name")
        name = texture if isinstance(texture, str) and texture else weapon_id
        paths = []

        def add(path: str):
            paths.append(path)
            candidates[hash64(path)] = (path, False)

        if isinstance(bundle, str) and bundle:
            add(f"guis/dlcs/{bundle}/textures/pd2/blackmarket/icons/weapons/{name}")
        add(f"guis/textures/pd2/blackmarket/icons/weapons/{name}")
        per_id[weapon_id] = paths

    textures, duplicates = index_textures(str(assets_dir), candidates)
    print(
        f"texture candidates: {len(candidates)}; matches: {len(textures)}; duplicates: {duplicates}"
    )

    chosen = {}
    for record in records:
        weapon_id = record["id"]
        for path in per_id[weapon_id]:
            h = hash64(path)
            if h in textures:
                chosen[weapon_id] = (path, textures[h])
                break
    missing_icons_ids = [r["id"] for r in records if r["id"] not in chosen]
    if missing_icons_ids:
        print(f"MISSING icons ({len(missing_icons_ids)}): {missing_icons_ids}")

    if not os.environ.get("PD2_SKIP_ICONS"):
        icons_dir = root_dir / "public/assets/weapons"
        icons_dir.mkdir(parents=True, exist_ok=True)
        for record in records:
            weapon_id = record["id"]
            if weapon_id not in chosen:
                continue
            _, (crate_name, entry, _, _) = chosen[weapon_id]
            dds = extract_texture(str(assets_dir), crate_name, entry)
            write_webp(dds, icons_dir / f"{weapon_id}.webp")

    # Frozen codec order: keep ids already present in weaponIndex.ts, append new.
    index_path = root_dir / "src/data/weaponIndex.ts"
    existing_primary: list[str] = []
    existing_secondary: list[str] = []
    if index_path.exists():
        src = index_path.read_text(encoding="utf-8")
        for slot, target in (("PRIMARY", existing_primary), ("SECONDARY", existing_secondary)):
            m = re.search(rf"export const {slot}_WEAPON_IDS[^=]*=\s*\[(.*?)\]", src, re.S)
            if m:
                target.extend(re.findall(r'"([^"]+)"', m.group(1)))
    primary_ids = [r["id"] for r in records if r["slot"] == "primary"]
    secondary_ids = [r["id"] for r in records if r["slot"] == "secondary"]
    for target, current in ((existing_primary, primary_ids), (existing_secondary, secondary_ids)):
        for weapon_id in current:
            if weapon_id not in target:
                target.append(weapon_id)

    default_primary = "amcar" if "amcar" in primary_ids else (primary_ids[0] if primary_ids else "")
    default_secondary = "glock_17" if "glock_17" in secondary_ids else (
        secondary_ids[0] if secondary_ids else ""
    )

    index_lines = [
        "// Generated by scripts/extract_weapons.py — do not edit by hand.",
        "// Frozen codec order: new ids are appended; never reorder existing ones.",
        "",
        "export const PRIMARY_WEAPON_IDS: string[] = [",
    ]
    index_lines += [f'  "{weapon_id}",' for weapon_id in existing_primary]
    index_lines += [
        "]",
        "",
        "export const SECONDARY_WEAPON_IDS: string[] = [",
    ]
    index_lines += [f'  "{weapon_id}",' for weapon_id in existing_secondary]
    index_lines += [
        "]",
        "",
        "export const WEAPON_CONCEALMENT: Record<string, number> = {",
    ]
    by_id = {r["id"]: r for r in records}
    for weapon_id in existing_primary + existing_secondary:
        record = by_id.get(weapon_id)
        if record and record["stats"]["concealment"] is not None:
            index_lines.append(
                f'  "{weapon_id}": {fmt_num(record["stats"]["concealment"])},'
            )
    index_lines += [
        "}",
        "",
        f'export const DEFAULT_PRIMARY_ID = "{default_primary}"',
        f'export const DEFAULT_SECONDARY_ID = "{default_secondary}"',
        "",
    ]
    index_path.parent.mkdir(parents=True, exist_ok=True)
    index_path.write_text("\n".join(index_lines), encoding="utf-8")

    # Full dataset.
    data_lines = [
        "// Generated by scripts/extract_weapons.py — do not edit by hand.",
        "",
        "export interface WeaponStats {",
        "  magazine: number | null",
        "  totalAmmo: number | null",
        "  rof: number | null",
        "  damage: number | null",
        "  accuracy: number | null",
        "  stability: number | null",
        "  concealment: number | null",
        "  threat: number | null",
        "  reload: number | null",
        "}",
        "",
        "export interface Weapon {",
        "  id: string",
        "  slot: 'primary' | 'secondary'",
        "  category: string",
        "  categories: string[]",
        "  nameId: string",
        "  descId: string",
        "  name: { en: string; ru: string }",
        "  description: { en: string; ru: string }",
        "  dlc: string | null",
        "  free: boolean",
        "  legacy: boolean",
        "  factoryId: string | null",
        "  parentId: string | null",
        "  stats: WeaponStats",
        "  image: string",
        "}",
        "",
        "export interface WeaponCategory {",
        "  key: string",
        "  slot: 'primary' | 'secondary'",
        "  name: { en: string; ru: string }",
        "}",
        "",
        "export const WEAPON_CATEGORIES: WeaponCategory[] = [",
    ]
    for slot, items in tabs.items():
        for tab in items:
            key = tab["key"]
            label = category_labels[key]
            data_lines.append("  {")
            data_lines.append(f'    key: "{key}",')
            data_lines.append(f'    slot: "{slot}",')
            data_lines.append(
                f'    name: {{ en: {json.dumps(label["en"], ensure_ascii=False)}, '
                f'ru: {json.dumps(label["ru"], ensure_ascii=False)} }},'
            )
            data_lines.append("  },")
    data_lines += [
        "]",
        "",
        "export const WEAPONS: Weapon[] = [",
    ]
    for record in records:
        data_lines.append("  {")
        data_lines.append(f'    id: "{record["id"]}",')
        data_lines.append(f'    slot: "{record["slot"]}",')
        data_lines.append(f'    category: "{record["category"]}",')
        data_lines.append(
            "    categories: ["
            + ", ".join(json.dumps(c) for c in record["categories"])
            + "],"
        )
        data_lines.append(f'    nameId: "{record["nameId"]}",')
        data_lines.append(f'    descId: "{record["descId"]}",')
        data_lines.append(
            f'    name: {{ en: {json.dumps(record["name"]["en"], ensure_ascii=False)}, '
            f'ru: {json.dumps(record["name"]["ru"], ensure_ascii=False)} }},'
        )
        data_lines.append(
            f'    description: {{ en: {json.dumps(record["description"]["en"], ensure_ascii=False)}, '
            f'ru: {json.dumps(record["description"]["ru"], ensure_ascii=False)} }},'
        )
        data_lines.append(
            f'    dlc: {json.dumps(record["dlc"]) if record["dlc"] else "null"},'
        )
        data_lines.append(f'    free: {"true" if record["free"] else "false"},')
        data_lines.append(f'    legacy: {"true" if record["legacy"] else "false"},')
        data_lines.append(
            f'    factoryId: {json.dumps(record["factoryId"]) if record["factoryId"] else "null"},'
        )
        data_lines.append(
            f'    parentId: {json.dumps(record["parentId"]) if record["parentId"] else "null"},'
        )
        data_lines.append("    stats: {")
        for key in (
            "magazine",
            "totalAmmo",
            "rof",
            "damage",
            "accuracy",
            "stability",
            "concealment",
            "threat",
            "reload",
        ):
            value = record["stats"][key]
            data_lines.append(f"      {key}: {fmt_num(value) if value is not None else 'null'},")
        data_lines.append("    },")
        data_lines.append(f'    image: "{record["image"]}",')
        data_lines.append("  },")
    data_lines += [
        "]",
        "",
        "export const WEAPON_BY_ID = Object.fromEntries(",
        "  WEAPONS.map((weapon) => [weapon.id, weapon]),",
        ") as Record<string, Weapon>",
        "",
        "export const WEAPONS_BY_SLOT: Record<'primary' | 'secondary', Weapon[]> = {",
        "  primary: WEAPONS.filter((weapon) => weapon.slot === 'primary'),",
        "  secondary: WEAPONS.filter((weapon) => weapon.slot === 'secondary'),",
        "}",
        "",
    ]
    data_path = root_dir / "src/data/weapons.ts"
    data_path.write_text("\n".join(data_lines), encoding="utf-8")

    # ---- Verification ----
    failures = []
    for record in records:
        if not record["name"]["en"] or not record["name"]["ru"]:
            failures.append(
                f'{record["id"]}: empty name en={record["name"]["en"]!r} ru={record["name"]["ru"]!r}'
            )
        for key, value in record["stats"].items():
            if value is not None and not math.isfinite(float(value)):
                failures.append(f'{record["id"]}: non-finite {key}')
        icon_file = root_dir / "public" / record["image"].lstrip("/")
        if not icon_file.exists():
            failures.append(f'{record["id"]}: missing icon file {icon_file}')
    primary_records = [r for r in records if r["slot"] == "primary"]
    secondary_records = [r for r in records if r["slot"] == "secondary"]
    if not primary_records or not secondary_records:
        failures.append("no primary or secondary weapons extracted")

    reference = by_id.get("ak74")
    if reference is None:
        failures.append("ak74 reference missing")
    else:
        expected = {
            "magazine": 30,
            "totalAmmo": 150,
            "damage": 63,
            "concealment": 16,
        }
        for key, value in expected.items():
            if reference["stats"][key] != value:
                failures.append(
                    f'ak74 {key}: {reference["stats"][key]!r} != {value!r}'
                )
        if reference["category"] != "assault_rifle":
            failures.append(f'ak74 category: {reference["category"]!r}')

    print()
    print(f"primary: {len(primary_records)}; secondary: {len(secondary_records)}; total: {len(records)}")
    print(
        f'names en/ru non-empty: {sum(1 for r in records if r["name"]["en"] and r["name"]["ru"])}/{len(records)}'
    )
    print(
        f'icons written: {sum(1 for r in records if (root_dir / "public" / r["image"].lstrip("/")).exists())}/{len(records)}'
    )
    print(f"missing stats skipped: {len(missing_stats)} {missing_stats}")
    legacy_records = [r for r in records if r["legacy"]]
    paid_records = [r for r in records if r["dlc"] and not r["free"] and not r["legacy"]]
    print(
        f"availability: legacy={len(legacy_records)} paid_dlc={len(paid_records)} "
        f"free_or_base={len(records) - len(legacy_records) - len(paid_records)}"
    )
    if legacy_records:
        print(
            "legacy ids: "
            + ", ".join(
                f'{r["id"]}({r["dlc"]})' for r in sorted(legacy_records, key=lambda r: r["id"])
            )
        )
    if reference:
        print("ak74:", json.dumps(reference["stats"] | {"category": reference["category"]}, ensure_ascii=False))
    if failures:
        print(f"FAILURES ({len(failures)}):")
        for failure in failures:
            print("  " + failure)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
