import importlib.util
import json
import os
import sys

from prompt_style import node
from prompt_style.library import PROMPT, load_library

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def inputs():
    return {s.args[0]: s for s in node.PromptStyle.define_schema().kwargs["inputs"]}


def schema_library():
    return inputs()["styles"].kwargs["extra_dict"]["library"]


def add_style_file(user_dir, name, entries):
    folder = user_dir / "default" / "ahx-styles"
    folder.mkdir(parents=True)
    (folder / name).write_text(json.dumps(entries), encoding="utf-8")


def test_user_file_replaces_only_its_type(user_dir):
    add_style_file(user_dir, "Lighting.json", [{"name": "Mine", "text": "my light"}])
    assert node.user_library() == load_library(node.BUILTIN_STYLES) | {"Lighting": {"Mine": "my light"}}


def test_nothing_is_written_to_the_user_folder(user_dir):
    schema_library()
    node.PromptStyle.execute("a cat", 0, [{"type": "Lighting", "style": "Golden hour"}])
    assert not os.listdir(user_dir)


def test_schema(user_dir):
    assert list(inputs()) == ["prompt", "seed", "styles"]
    assert inputs()["seed"].kwargs["control_after_generate"] is True
    assert node.StyleStack.io_type == "AHX_STYLE_STACK"
    # The JS gets the library in file order, as [name, text] pairs.
    library = load_library(node.BUILTIN_STYLES)
    assert schema_library() == {kind: list(styles.items()) for kind, styles in library.items()}


def test_new_style_files_show_up_without_restart(user_dir):
    add_style_file(user_dir, "My styles.json", [{"name": "Test", "text": "my style"}])
    assert schema_library()["My styles"] == [("Test", "my style")]


def test_execute(user_dir):
    rows = [{"type": "Lighting", "style": "Golden hour"}, {"type": PROMPT}, {"type": "View angle", "style": "Low angle"}]
    library = load_library(node.BUILTIN_STYLES)
    light, angle = library["Lighting"]["Golden hour"], library["View angle"]["Low angle"]
    out = node.PromptStyle.execute("a cat", 0, rows)
    assert out.args == (f"{light}.\na cat.\n{angle}.", "Lighting / Golden hour, View angle / Low angle")
    # The node shows the style texts, one per line.
    assert out.kwargs["ui"].args == (f"{light}\n{angle}",)


def test_pack_registers_the_node(user_dir, monkeypatch):
    spec = importlib.util.spec_from_file_location("ahx_suite", os.path.join(ROOT, "__init__.py"), submodule_search_locations=[ROOT])
    pack = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, "ahx_suite", pack)
    spec.loader.exec_module(pack)
    for node_id, cls in pack.NODE_CLASS_MAPPINGS.items():
        assert cls.define_schema().kwargs["node_id"] == node_id
    assert list(pack.NODE_CLASS_MAPPINGS) == ["AHX_PromptStyle"]
    assert os.path.isdir(os.path.join(ROOT, pack.WEB_DIRECTORY))
