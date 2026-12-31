"""Style library: one <type>.json file per style type, a list of {"name", "text"} entries."""

import json
import logging
import os
import random
import re

# Row values of the style stack; web/style_stack.js uses the same strings.
PROMPT = "(prompt)"
RANDOM = "(random)"
CYCLE = "(cycle)"
# {a|b|c} in a style text picks one of the options.
CHOICES = re.compile(r"\{([^{}]*)\}")


def load_library(*folders):
    """Return {type: {style name: text}} from <type>.json files; a file in a later folder replaces the same type."""
    library = {}
    for path in [os.path.join(folder, file) for folder in folders if os.path.isdir(folder) for file in os.listdir(folder)]:
        file = os.path.basename(path)
        kind, ext = os.path.splitext(file)
        if ext.lower() != ".json":
            continue
        try:
            # utf-8-sig: Notepad may save a BOM.
            with open(path, encoding="utf-8-sig") as f:
                styles = {s["name"]: s["text"] for s in json.load(f)}
        except (OSError, ValueError, KeyError, TypeError) as e:
            # A typo in one hand-edited file should not take the whole node down.
            logging.warning(f"Prompt Style (ahx): skipped {file}: {e}")
            continue
        if styles:
            library[kind] = styles
    return dict(sorted(library.items(), key=lambda item: item[0].lower()))


def join(first, second):
    """Join two prompt blocks with a comma, or a space when the first already ends with punctuation."""
    first, second = first.strip(), second.strip()
    if not first or not second:
        return first or second
    return first + (" " if first[-1] in ".,;:!?" else ", ") + second


def pick(library, row, rng):
    """Return ('Type / Style' label, text with its {a|b} choices made) for one style row."""
    kind, name = row["type"], row["style"]
    styles = library.get(kind)
    # Rows outlive style files: name the row to fix, since ComfyUI's popup only says the node failed.
    if styles is None:
        raise ValueError(f"Prompt Style (ahx): the style type '{kind}' is not in your style library. "
                         "Pick another type on that row.")
    if name == RANDOM:
        name = rng.choice(list(styles))
    elif name == CYCLE:
        name = list(styles)[row.get("index", 0) % len(styles)]
    elif name not in styles:
        raise ValueError(f"Prompt Style (ahx): the style '{name}' is not in '{kind}'. Pick another style on that row.")
    text = CHOICES.sub(lambda m: rng.choice(m.group(1).split("|")).strip(), styles[name])
    return f"{kind} / {name}", text


def apply_styles(library, prompt, rows, seed):
    """Return (styled prompt, style labels, style texts) for the stack rows, top to bottom."""
    if not any(row["type"] == PROMPT for row in rows):
        rows = [{"type": PROMPT}, *rows]
    # One generator for every random pick and {a|b} choice, so they don't repeat in lockstep.
    rng = random.Random(seed)
    styled, labels, texts = "", [], []
    for row in rows:
        if row.get("off"):
            continue
        if row["type"] == PROMPT:
            styled = join(styled, prompt)
            continue
        label, text = pick(library, row, rng)
        styled = join(styled, text)
        labels.append(label)
        texts.append(text)
    return styled, labels, texts
