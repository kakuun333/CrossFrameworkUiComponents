"""Regression checks for live component dependencies and invalid saves."""

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1] / "skills/cross-framework-ui-components"
sys.path.insert(0, str(SKILL / "scripts"))
from preview import Preview
sys.path.pop(0)


class PreviewStartupTests(unittest.TestCase):
    def test_missing_dependencies_report_install_command_before_serving(self):
        scripts = SKILL / "scripts"
        result = subprocess.run(
            [sys.executable, "-E", "-S", str(scripts / "preview.py"),
             str(SKILL / "assets/component.template.yaml"), "--no-open"],
            text=True, capture_output=True, timeout=10,
        )
        self.assertEqual(result.returncode, 1)
        self.assertIn("python -m pip install -r", result.stderr)
        self.assertIn(str(scripts / "requirements.txt"), result.stderr)


class PreviewTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.assets = Path(temp.name).resolve() / "assets"
        shutil.copytree(SKILL / "assets", self.assets)
        self.source = self.assets / "examples/notification-settings/component.yaml"
        self.library = self.assets / "components"
        self.preview = Preview(self.source, library=self.library)

    def model(self):
        _, body = self.preview.snapshot()
        result = json.loads(body)
        self.assertIsNone(result["error"])
        return result["model"]

    def test_dependency_graph_and_child_reload(self):
        first = self.model()
        self.assertEqual(first["root"], "NotificationSettings")
        self.assertEqual(set(first["specs"]), {"NotificationSettings", "Switch", "Button"})
        tag, _ = self.preview.snapshot()
        self.assertEqual(self.preview.snapshot()[0], tag)
        child = self.library / "inputs/switch/component.yaml"
        child.write_text(child.read_text(encoding="utf8").replace("$color_primary", '"#ABCDEF"') + "\n", encoding="utf8")
        second = self.model()
        self.assertEqual(second["specs"]["Switch"]["tokens"]["track_on"]["value"], "#ABCDEF")
        self.assertNotEqual(self.preview.snapshot()[0], tag)

    def test_theme_reaches_nested_controls(self):
        model = self.model()
        for mode, color in (("light", "#6750A4"), ("dark", "#D0BCFF")):
            specs = model["themes"][mode]
            self.assertEqual(specs["Switch"]["tokens"]["track_on"]["value"], color)
            self.assertEqual(specs["Button"]["tokens"]["primary"]["value"], color)
        custom = self.assets / "custom.yaml"
        custom.write_text('name: Test\ntokens: { accent: "#BCDEF0" }\n', encoding="utf8")
        self.preview = Preview(self.source, theme=custom, library=self.library)
        self.assertEqual(self.model()["specs"]["Switch"]["tokens"]["track_on"]["value"], "#BCDEF0")

    def test_switch_uses_shared_check_inside_handle(self):
        spec = self.model()["specs"]["Switch"]
        thumb = next(child for child in spec["structure"]["children"] if child["id"] == "thumb")
        check, = thumb["children"]
        self.assertEqual(check["asset"], "@/icons/check.svg")
        self.assertEqual(check["visible"], {"ref": "properties.checked"})
        self.assertEqual(check["layout"]["anchor_x"], "center")
        self.assertEqual(check["layout"]["anchor_y"], "center")
        self.assertEqual(self.preview.image("Switch", check["asset"])[1],
                         (SKILL / "assets/icons/check.svg").read_bytes())

    def test_checkbox_preview_exposes_mixed_selection_and_animated_mark(self):
        self.preview = Preview(self.library / "inputs/checkbox/component.yaml", library=self.library)
        spec = self.model()["specs"]["Checkbox"]
        self.assertEqual(spec["behavior"]["state_management"], "controlled")
        self.assertEqual(spec["accessibility"]["role"], "checkbox")
        self.assertEqual(spec["accessibility"]["value"], {
            "op": "if", "args": [{"ref": "properties.indeterminate"}, "mixed", {"ref": "properties.checked"}],
        })
        nodes = {child["id"]: child for child in spec["structure"]["children"]}
        mark, = nodes["fill"]["children"]
        self.assertEqual(mark["kind"], "polyline")
        self.assertEqual(mark["style"]["points"][-1], mark["style"]["points"][1])
        self.assertEqual([item["duration_ms"] for item in spec["animations"]
                          if "style.scale" in item["properties"]], [350, 150])
        self.assertTrue(all(item["respect_reduced_motion"] for item in spec["animations"]))

    def test_bottom_sheet_anchors_and_motion(self):
        self.preview = Preview(self.library / "layout/bottom-sheet/component.yaml", library=self.library)
        spec = self.model()["specs"]["BottomSheet"]
        self.assertFalse(spec["properties"]["open"]["default"])
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["standard", "modal"])
        scrim, surface = spec["structure"]["children"]
        self.assertEqual(scrim["visible"]["args"], [{"ref": "properties.variant"}, "modal"])
        self.assertEqual(surface["layout"]["max_width"], 640)
        handle, header, body, footer = surface["children"]
        self.assertEqual(handle["accessibility"]["role"], "button")
        self.assertEqual(handle["children"][0]["layout"], {"width": 32, "height": 4})
        self.assertEqual(body["slot"], "content")
        self.assertEqual(header["children"][-1]["component_events"]["activated"]["event"], "dismissed")
        self.assertEqual(footer["children"][0]["component"], "Button")
        self.assertEqual([(a["target"], a["easing"], a["duration_ms"]) for a in spec["animations"]],
                         [("surface", "expressive_spatial", 400), ("surface", "expressive_fast_effects", 160),
                          ("scrim", "expressive_effects", 200)])
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))

    def test_side_sheet_navigation_and_actions(self):
        self.preview = Preview(self.library / "layout/side-sheet/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["SideSheet"]
        self.assertFalse(spec["properties"]["open"]["default"])
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["standard", "modal"])
        scrim, surface = spec["structure"]["children"]
        self.assertEqual(scrim["visible"]["args"], [{"ref": "properties.variant"}, "modal"])
        divider, header, body, footer = surface["children"]
        self.assertIn("Divider", model["specs"])
        self.assertEqual(divider["component"], "Divider")
        self.assertEqual(divider["component_properties"]["orientation"], "vertical")
        self.assertEqual(body["slot"], "content")
        back, _, close = header["children"]
        self.assertEqual(back["visible"], {"ref": "properties.show_back"})
        for button, event in [(back, "back_requested"), (close, "dismissed"),
                              (footer["children"][0], "action_activated")]:
            self.assertEqual(button["component_events"]["activated"], {"event": event, "payload": {}})
        self.assertEqual(self.preview.image("SideSheet", back["component_properties"]["icon"])[0], "image/svg+xml")
        for theme, standard, modal in [("light", "#FEF7FF", "#F7F2FA"), ("dark", "#141218", "#1D1B20")]:
            tokens = model["themes"][theme]["SideSheet"]["tokens"]
            self.assertEqual((tokens["surface"]["value"], tokens["panel"]["value"]), (standard, modal))

    def test_progress_indicator_contract(self):
        self.preview = Preview(self.library / "communication/progress-indicator/component.yaml", library=self.library)
        spec = self.model()["specs"]["ProgressIndicator"]
        props = spec["properties"]
        self.assertEqual(props["variant"]["enum_values"], ["linear", "circular"])
        self.assertFalse(props["wavy"]["default"])
        self.assertFalse(props["indeterminate"]["default"])
        self.assertEqual(spec["accessibility"]["role"], "progressbar")
        self.assertFalse(spec["accessibility"]["focusable"])
        self.assertEqual(spec["events"], {})
        for token, expected in {"stroke": 4, "gap": 4, "diameter": 40, "wave_diameter": 48,
                                "wave_height": 10, "linear_cycle": 1750, "circular_cycle": 6000,
                                "wave_period": 1000}.items():
            self.assertEqual(spec["tokens"][token]["value"], expected)

    def test_carousel_layouts_and_media(self):
        self.preview = Preview(self.library / "layout/carousel/component.yaml", library=self.library)
        spec = self.model()["specs"]["Carousel"]
        fields = spec["properties"]
        self.assertEqual(fields["layout"]["enum_values"], [
            "multi_browse", "uncontained", "uncontained_multi_aspect_ratio", "hero",
            "center_aligned_hero", "full_screen",
        ])
        self.assertEqual(fields["alignment"]["enum_values"], ["start", "center"])
        self.assertFalse(spec["accessibility"]["focusable"])
        self.assertEqual(spec["structure"]["style"]["border_width"], 0)
        self.assertTrue(spec["structure"]["children"][0]["accessibility"]["focusable"])
        self.assertEqual(spec["tokens"]["focus_opacity"]["value"], 0.10)
        self.assertEqual(spec["behavior"]["state_management"], "controlled")
        self.assertEqual(spec["events"]["current_index_changed"]["payload"]["current_index"]["type"], "integer")
        items = fields["items"]["default"]
        self.assertGreater(len({item["aspect_ratio"] for item in items}), 1)
        for item in items:
            self.assertTrue(item["alt_text"])
            mime, media = self.preview.image("Carousel", item["source"])
            self.assertEqual(mime, "image/svg+xml")
            self.assertIn(b"<svg", media)

    def test_dialog_action_routes(self):
        self.preview = Preview(self.library / "communication/dialog/component.yaml", library=self.library)
        specs = self.model()["specs"]
        self.assertTrue({"Button", "IconButton"} <= specs.keys())
        spec = specs["Dialog"]
        self.assertFalse(spec["properties"]["open"]["default"])
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["basic", "full_screen"])
        self.assertEqual(spec["structure"]["accessibility"]["role"], "dialog")
        header, body, footer = spec["structure"]["children"][1]["children"]
        self.assertEqual(body["children"][1]["slot"], "content")
        for dismiss, confirm in (header["children"][::2], footer["children"]):
            self.assertEqual(dismiss["component_events"]["activated"], {"event": "dismissed", "payload": {}})
            self.assertEqual(confirm["component_events"]["activated"], {"event": "confirmed", "payload": {}})
            self.assertEqual(confirm["component_properties"]["disabled"], {"ref": "properties.confirm_disabled"})

    def test_extended_fab_sizes_and_motion(self):
        self.preview = Preview(self.library / "actions/extended-fab/component.yaml", library=self.library)
        spec = self.model()["specs"]["ExtendedFab"]
        props = spec["properties"]
        self.assertEqual(props["variant"]["enum_values"], ["small", "medium", "large"])
        self.assertTrue(props["expanded"]["default"])
        self.assertEqual(spec["accessibility"]["name"], {"ref": "properties.label"})
        self.assertEqual(self.preview.image("ExtendedFab", props["icon"]["default"])[0], "image/svg+xml")
        curves = {(a["target"], a["properties"][0]): a["easing"] for a in spec["animations"]}
        self.assertEqual(curves["button", "layout.width"], "expressive_fast_spatial")
        self.assertEqual(curves["caption", "style.opacity"], "expressive_fast_effects")
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))

    def test_floating_action_button_sizes_and_motion(self):
        self.preview = Preview(self.library / "actions/floating-action-button/component.yaml", library=self.library)
        specs = self.model()["specs"]
        self.assertIn("Tooltip", specs)
        spec = specs["FloatingActionButton"]
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["fab", "medium", "large"])
        self.assertEqual(self.preview.image("FloatingActionButton", spec["properties"]["icon"]["default"])[0],
                         "image/svg+xml")
        surface = spec["structure"]["children"][0]
        self.assertEqual((surface["layout"]["width"], surface["style"]["corner_radius"],
                          surface["children"][1]["layout"]["width"]), (56, 16, 24))
        overrides = {variant["name"]: variant["overrides"] for variant in spec["variants"]}
        for name, size, radius, icon in [("medium", 80, 20, 28), ("large", 96, 28, 36)]:
            panel, glyph = overrides[name]
            self.assertEqual((panel["layout"]["width"], panel["style"]["corner_radius"],
                              glyph["layout"]["width"]), (size, radius, icon))
        self.assertEqual(overrides["hidden"][0]["style"], {"scale": 0.2, "opacity": 0})
        self.assertEqual([a["easing"] for a in spec["animations"] if a["target"] == "surface"],
                         ["expressive_fast_spatial", "expressive_fast_effects"])
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))

    def test_fab_menu_contract(self):
        self.preview = Preview(self.library / "actions/fab-menu/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["FabMenu"]
        props = spec["properties"]
        self.assertEqual(props["size"]["enum_values"], ["default", "medium", "large"])
        self.assertEqual(props["color"]["enum_values"], ["primary", "secondary", "tertiary"])
        self.assertFalse(props["expanded"]["default"])
        items = props["items"]["default"]
        self.assertTrue(2 <= len(items) <= 6)
        self.assertEqual(len({item["id"] for item in items}), len(items))
        for item in items:
            self.assertEqual(self.preview.image("FabMenu", item["icon"])[0], "image/svg+xml")
        self.assertEqual(spec["tokens"]["item_height"]["value"], 56)
        self.assertEqual(spec["tokens"]["stagger_stiffness"]["value"], 800)
        self.assertEqual({a["easing"] for a in spec["animations"]},
                         {"expressive_fast_spatial", "expressive_fast_effects"})
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))
        for mode in ("light", "dark"):
            tokens = model["themes"][mode]["FabMenu"]["tokens"]
            for color in props["color"]["enum_values"]:
                self.assertNotEqual(tokens[color]["value"], tokens[color + "_container"]["value"])

    def test_divider(self):
        self.preview = Preview(self.library / "layout/divider/component.yaml", library=self.library)
        spec = self.model()["specs"]["Divider"]
        props = spec["properties"]
        self.assertEqual(props["orientation"]["enum_values"], ["horizontal", "vertical"])
        self.assertEqual(props["orientation"]["default"], "horizontal")
        self.assertEqual([props[key]["default"] for key in ("inset_start", "inset_end")], [0, 0])
        self.assertEqual(spec["tokens"]["thickness"]["value"], 1)
        self.assertEqual(spec["structure"]["layout"]["width"], "fill")
        self.assertEqual(spec["variants"][0]["overrides"][0]["layout"]["height"], "fill")
        self.assertEqual(spec["structure"]["children"][0]["kind"], "separator")
        self.assertTrue(spec["accessibility"]["hidden"])
        self.assertFalse(spec["accessibility"]["focusable"])
        self.assertFalse(spec["events"] or spec["behavior"]["interactions"] or spec["animations"])

    def test_lists_row_actions_and_motion(self):
        self.preview = Preview(self.library / "layout/lists/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["Lists"]
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["standard", "segmented"])
        self.assertEqual(set(spec["events"]), {"item_activated", "action_activated", "item_reordered"})
        self.assertFalse(spec["properties"]["reorderable"]["default"])
        self.assertFalse(spec["state"]["dragging"]["default"])
        self.assertEqual(spec["tokens"]["auto_scroll_gain"]["value"], 10)
        self.assertEqual(spec["tokens"]["auto_scroll_max_speed"]["value"], 960)
        move = spec["events"]["item_reordered"]["payload"]
        self.assertEqual({key: field["type"] for key, field in move.items() if field["required"]},
                         {"item_id": "string", "from_index": "integer", "to_index": "integer"})
        row, placeholder = spec["structure"]["children"]
        handle = next(node for node in row["children"] if node["id"] == "drag_handle")
        self.assertEqual(handle["visible"], {"ref": "properties.reorderable"})
        self.assertEqual(self.preview.image("Lists", handle["children"][0]["asset"])[0], "image/svg+xml")
        self.assertEqual(placeholder["visible"], {"ref": "state.dragging"})
        self.assertIn("style.translate_y_fraction", spec["animations"][0]["properties"])
        self.assertIn("style.shadow", spec["animations"][1]["properties"])
        self.assertEqual([spec["tokens"][key]["value"] for key in
                          ("one_line", "two_line", "three_line", "segmented_gap")], [56, 72, 88, 2])
        self.assertEqual([entry["easing"] for entry in spec["animations"]],
                         ["expressive_fast_spatial", "expressive_effects"])
        for item in spec["properties"]["items"]["default"]:
            for key in ("leading_icon", "action_icon"):
                self.assertEqual(self.preview.image("Lists", item[key])[0], "image/svg+xml")
        for mode in ("light", "dark"):
            colors = model["themes"][mode]["Lists"]["tokens"]
            self.assertNotEqual(colors["surface"]["value"], colors["selected"]["value"])

    def test_grid_view_virtualized_selection_contract(self):
        self.preview = Preview(self.library / "layout/grid-view/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["GridView"]
        props = spec["properties"]
        self.assertEqual(props["columns"]["default"], 0)
        self.assertEqual(props["selection_mode"]["enum_values"], ["single", "multiple"])
        self.assertEqual(spec["events"]["selected_ids_changed"]["payload"]["selected_ids"]["type"], "array")
        self.assertIn("item", spec["slots"])
        self.assertEqual(spec["structure"]["layout"]["overflow"], "scroll")
        for mode in ("light", "dark"):
            colors = model["themes"][mode]["GridView"]["tokens"]
            self.assertNotEqual(colors["selected"]["value"], colors["surface"]["value"])

    def test_loading_indicator_motion_and_themes(self):
        self.preview = Preview(self.library / "communication/loading-indicator/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["LoadingIndicator"]
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["default", "contained"])
        self.assertNotIn("progress", spec["properties"])
        self.assertEqual(spec["accessibility"]["role"], "progressbar")
        self.assertNotIn("value", spec["accessibility"])
        for token, value in {"size": 48, "active_size": 38, "morph_interval": 650,
                             "rotation_period": 4666, "step_angle": 90, "stiffness": 200, "damping_ratio": 0.6}.items():
            self.assertEqual(spec["tokens"][token]["value"], value)
        for mode in ("light", "dark"):
            tokens = model["themes"][mode]["LoadingIndicator"]["tokens"]
            self.assertNotEqual(tokens["container"]["value"], tokens["on_container"]["value"])

    def test_icon_button_assets_and_feedback(self):
        self.preview = Preview(self.library / "actions/icon-button/component.yaml", library=self.library)
        specs = self.model()["specs"]
        self.assertIn("Tooltip", specs)
        spec = specs["IconButton"]
        props = spec["properties"]
        self.assertEqual(props["variant"]["enum_values"], ["default", "toggle"])
        self.assertEqual(props["width"]["enum_values"], ["narrow", "default", "wide"])
        self.assertEqual(spec["structure"]["layout"]["min_width"], 48)
        self.assertEqual(spec["structure"]["layout"]["min_height"], 48)
        for prop, style in [("icon", "outline"), ("selected_icon", "filled")]:
            asset = props[prop]["default"]
            self.assertEqual(asset, f"@/icons/bookmark-{style}.svg")
            self.assertEqual(self.preview.image("IconButton", asset)[0], "image/svg+xml")
        self.assertTrue(all(item["respect_reduced_motion"] for item in spec["animations"]))

    def test_button_group_contract(self):
        self.preview = Preview(self.library / "actions/button-group/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["ButtonGroup"]
        self.assertIn("Button", model["specs"])
        self.assertEqual(spec["structure"]["children"][0]["component"], "Button")
        props = spec["properties"]
        self.assertEqual(props["variant"]["enum_values"], ["standard", "connected"])
        self.assertEqual(props["size"]["enum_values"], ["xs", "s", "m", "l", "xl"])
        self.assertEqual(props["selection_mode"]["enum_values"], ["none", "single", "multiple"])
        self.assertFalse(props["selection_required"]["default"])
        self.assertEqual(spec["events"]["selected_ids_changed"]["payload"]["selected_ids"]["type"], "array")
        self.assertEqual(spec["tokens"]["expansion"]["value"], 0.15)
        self.assertEqual([(a["easing"], a["duration_ms"]) for a in spec["animations"]],
                         [("expressive_fast_spatial", 320), ("expressive_fast_effects", 160)])
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))
        self.assertEqual(spec["accessibility"]["role"], "group")

    def test_vertical_menu_actions(self):
        self.preview = Preview(self.library / "actions/vertical-menu/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["VerticalMenu"]
        self.assertEqual(spec["accessibility"]["role"], "menu")
        self.assertTrue(spec["properties"]["open"]["default"])
        self.assertEqual(spec["structure"]["enabled"], {"ref": "properties.open"})
        style = spec["structure"]["style"]
        self.assertEqual(style["border_width"], 0)
        self.assertEqual(spec["tokens"]["focus_opacity"]["value"], 0.10)
        self.assertEqual(style["transform_origin"], "anchor")
        self.assertEqual(style["scale"]["args"], [{"ref": "properties.open"}, 1, 0.8])
        self.assertEqual(style["opacity"]["args"], [{"ref": "properties.open"}, 1, 0])
        self.assertEqual([(a["properties"], a["easing"], a["duration_ms"]) for a in spec["animations"]],
                         [(["style.scale"], "expressive_fast_spatial", 320),
                          (["style.opacity"], "expressive_fast_effects", 160)])
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))
        items = spec["properties"]["items"]["default"]
        self.assertEqual([item["id"] for item in items], ["save", "copy", "reset"])
        self.assertTrue(items[1]["disabled"])
        self.assertTrue(items[2]["divider_before"])
        for item in items:
            self.assertEqual(self.preview.image("VerticalMenu", item["icon"])[0], "image/svg+xml")
        invoke, cancel = spec["behavior"]["interactions"]
        self.assertEqual(invoke["when"], {"ref": "properties.open"})
        self.assertEqual(cancel["when"], invoke["when"])
        self.assertEqual(invoke["actions"][0]["payload"], {"item_id": {"ref": "event.value"}})
        self.assertEqual(cancel["trigger"]["key"], "escape")
        self.assertEqual(cancel["actions"][0]["event"], "dismissed")
        for mode, color in [("light", "#F3EDF7"), ("dark", "#211F26")]:
            self.assertEqual(model["themes"][mode]["VerticalMenu"]["tokens"]["surface"]["value"], color)

    def test_date_picker(self):
        self.preview = Preview(self.library / "inputs/date-picker/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["DatePicker"]
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["docked", "modal", "modal_input"])
        self.assertEqual(spec["properties"]["selected_date"]["default"], "")
        self.assertEqual(spec["behavior"]["state_management"], "controlled")
        self.assertEqual(spec["events"]["selected_date_changed"]["payload"]["selected_date"]["type"], "string")
        for mode, color in [("light", "#6750A4"), ("dark", "#D0BCFF")]:
            self.assertEqual(model["themes"][mode]["DatePicker"]["tokens"]["primary"]["value"], color)

    def test_exposed_dropdown_menu(self):
        self.preview = Preview(self.library / "inputs/exposed-dropdown-menu/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["ExposedDropdownMenu"]
        props = spec["properties"]
        self.assertEqual(props["mode"]["default"], "read_only")
        self.assertEqual(props["mode"]["enum_values"], ["read_only", "editable"])
        self.assertIn(props["selected_id"]["default"], [item["id"] for item in props["items"]["default"]])
        anchor, toggle, options = spec["structure"]["children"]
        self.assertEqual([anchor["component"], options["component"]], ["TextField", "VerticalMenu"])
        self.assertTrue({"TextField", "VerticalMenu"} <= model["specs"].keys())
        self.assertEqual(toggle["children"][0]["asset"], "@/icons/arrow-drop-down.svg")
        self.assertEqual(options["component_events"]["item_activated"],
                         {"event": "selected_id_changed", "payload": {"selected_id": "item_id"}})

    def test_scroll_view_measures_two_scrollbars(self):
        self.preview = Preview(self.library / "layout/scroll-view/component.yaml", library=self.library)
        model = self.model()
        view = model["specs"]["ScrollView"]
        viewport, vertical, horizontal = view["structure"]["children"]
        self.assertEqual(viewport["children"][0]["slot"], "content")
        self.assertEqual(view["properties"]["direction"]["enum_values"], ["vertical", "horizontal", "both"])
        self.assertEqual(set(view["events"]["scrolled"]["payload"]), {"x", "y"})
        for axis, bar in (("vertical", vertical), ("horizontal", horizontal)):
            self.assertEqual(bar["component"], "Scrollbar")
            self.assertEqual(bar["component_properties"]["orientation"], axis)
            self.assertEqual(bar["component_properties"]["disabled"], {"ref": "properties.disabled"})
        rail = model["specs"]["Scrollbar"]
        self.assertEqual(rail["accessibility"]["role"], "scrollbar")
        self.assertEqual(rail["tokens"]["minimum"]["value"], 32)
        for theme, ink in (("light", "#6750A4"), ("dark", "#D0BCFF")):
            self.assertEqual(model["themes"][theme]["Scrollbar"]["tokens"]["primary"]["value"], ink)
        for transition in rail["animations"]:
            self.assertEqual(transition["easing"], "expressive_fast_effects")
            self.assertTrue(transition["respect_reduced_motion"])

    def test_split_button(self):
        self.preview = Preview(self.library / "actions/split-button/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["SplitButton"]
        self.assertIn("VerticalMenu", model["specs"])
        self.assertEqual(spec["properties"]["size"]["enum_values"],
                         ["extra_small", "small", "medium", "large", "extra_large"])
        self.assertEqual(spec["structure"]["layout"]["gap"], 2)
        self.assertEqual(set(spec["events"]), {"activated", "item_activated"})
        for variant, height in zip(spec["variants"], [32, 40, 56, 96, 136]):
            nodes = {override["target"]: override for override in variant["overrides"]}
            self.assertEqual(nodes["primary_action"]["layout"]["height"], height)
            self.assertEqual(nodes["menu_button"]["layout"]["height"], height)
            self.assertEqual(nodes["options"]["layout"]["offset_y"], height + 4)
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))
        self.assertEqual(self.preview.image("SplitButton", "@/icons/arrow-drop-down.svg")[0], "image/svg+xml")

    def test_search_variants(self):
        self.preview = Preview(self.library / "navigation/search/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["Search"]
        self.assertFalse(spec["properties"]["show_scrim"]["default"])
        motions = spec["animations"]
        self.assertTrue(all(item["respect_reduced_motion"] for item in motions))
        self.assertEqual([(a["properties"][0], a["easing"], a["duration_ms"], a.get("delay_ms", 0))
                          for a in motions if a["target"] == "results"], [
            ("style.translate_y_fraction", "expressive_spatial", 400, 0),
            ("style.translate_y_fraction", "expressive_fast_spatial", 320, 0),
            ("style.opacity", "standard_accelerate", 100, 50),
            ("style.opacity", "standard_decelerate", 100, 0)])
        nodes = {node["id"]: node for node in spec["structure"]["children"]}
        self.assertEqual(nodes["popup"]["enabled"], {"ref": "state.expanded"})
        self.assertEqual(nodes["popup"]["children"][0]["style"]["translate_y_fraction"]["args"][-1], -0.5)
        self.assertEqual(nodes["scrim"]["style"]["opacity"]["args"][1], 0.32)
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["bar", "app_bar"])
        self.assertEqual(spec["properties"]["query"]["default"], "")
        self.assertIn("Volume", spec["properties"]["suggestions"]["default"])
        self.assertFalse(spec["state"]["expanded"]["default"])
        self.assertEqual(set(spec["events"]), {"query_changed", "submitted", "trailing_activated"})
        for icon in ("search", "tune", "globe", "close"):
            self.assertEqual(self.preview.image("Search", f"@/icons/{icon}.svg")[0], "image/svg+xml")
        for mode, color in [("light", "#ECE6F0"), ("dark", "#2B2930")]:
            self.assertEqual(model["themes"][mode]["Search"]["tokens"]["surface"]["value"], color)

    def test_snackbar(self):
        self.preview = Preview(self.library / "communication/snackbar/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["Snackbar"]
        self.assertEqual(spec["properties"]["duration_ms"]["default"], 4000)
        self.assertEqual(spec["structure"]["enabled"], {"ref": "properties.open"})
        style = spec["structure"]["style"]
        self.assertEqual(style["transform_origin"], "center")
        self.assertEqual([(a["properties"], a["easing"], a["duration_ms"]) for a in spec["animations"]],
                         [(["style.scale"], "expressive_fast_spatial", 320),
                          (["style.opacity"], "expressive_fast_effects", 160)])
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))
        for prop, end in (("scale", 0.8), ("opacity", 0)):
            self.assertEqual(style[prop], {"op": "if", "args": [{"ref": "properties.open"}, 1, end]})
        message, action, dismiss = spec["structure"]["children"]
        self.assertEqual(message["accessibility"]["role"], "status")
        self.assertEqual(dismiss["visible"], {"op": "lte", "args": [{"ref": "properties.duration_ms"}, 0]})
        self.assertEqual(self.preview.image("Snackbar", "@/icons/close.svg")[0], "image/svg+xml")
        for node, interaction, event in zip((action, dismiss), spec["behavior"]["interactions"],
                                            ("action_activated", "dismissed"), strict=True):
            self.assertEqual(interaction["when"], node["enabled"])
            self.assertEqual(interaction["actions"][0]["event"], event)
        for mode, color in [("light", "#D0BCFF"), ("dark", "#6750A4")]:
            self.assertEqual(model["themes"][mode]["Snackbar"]["tokens"]["action"]["value"], color)

    def test_tooltip_variants(self):
        self.preview = Preview(self.library / "communication/tooltip/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["Tooltip"]
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["plain", "rich"])
        self.assertEqual(spec["properties"]["variant"]["default"], "plain")
        self.assertEqual(spec["structure"]["accessibility"]["role"], "tooltip")
        self.assertTrue(spec["properties"]["open"]["default"])
        style = spec["structure"]["style"]
        self.assertEqual(style["transform_origin"], "center")
        for prop, closed in [("scale", 0.8), ("opacity", 0)]:
            self.assertEqual(style[prop], {"op": "if", "args": [{"ref": "properties.open"}, 1, closed]})
        enter, leave = spec["animations"]
        self.assertEqual(enter["when"], {"ref": "properties.open"})
        self.assertEqual(leave["when"], {"op": "not", "args": [enter["when"]]})
        for animation, duration, easing in [(enter, 150, "ease_out"), (leave, 100, "ease_in")]:
            self.assertEqual(animation["target"], "surface")
            self.assertEqual(animation["properties"], ["style.scale", "style.opacity"])
            self.assertEqual(animation["duration_ms"], duration)
            self.assertEqual(animation["easing"], easing)
            self.assertTrue(animation["respect_reduced_motion"])
        action = spec["structure"]["children"][-1]
        self.assertFalse(action["visible"])
        interaction, = spec["behavior"]["interactions"]
        self.assertEqual(interaction["when"], action["enabled"])
        self.assertEqual(interaction["actions"][0]["event"], "action_activated")
        for mode, inverse, surface in [("light", "#322F35", "#F3EDF7"), ("dark", "#E6E0E9", "#211F26")]:
            tokens = model["themes"][mode]["Tooltip"]["tokens"]
            self.assertEqual(tokens["inverse"]["value"], inverse)
            self.assertEqual(tokens["surface"]["value"], surface)

    def test_navigation_rail_destinations(self):
        self.preview = Preview(self.library / "navigation/navigation-rail/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["NavigationRail"]
        self.assertEqual(spec["accessibility"]["role"], "navigation")
        self.assertEqual(
            [(a["target"], a["properties"], a["easing"], a["duration_ms"], a["respect_reduced_motion"])
             for a in spec["animations"]],
            [("rail", ["layout.width"], "expressive_spatial", 400, True),
             ("items", ["layout.gap"], "expressive_spatial", 400, True)],
        )
        expanded = next(v for v in spec["variants"] if v["name"] == "expanded")
        overrides = {item["target"]: item["layout"] for item in expanded["overrides"]}
        self.assertEqual(overrides["items"]["gap"], 0)
        fields = spec["properties"]
        destinations = fields["destinations"]["default"]
        badge = model["specs"]["Badge"]
        self.assertEqual(badge["properties"]["variant"]["enum_values"], ["small", "large"])
        self.assertTrue(badge["accessibility"]["hidden"])
        self.assertFalse(badge["accessibility"]["focusable"])
        self.assertEqual([(item["badge"]["variant"], item["badge"].get("label"))
                          for item in destinations if "badge" in item],
                         [("small", None), ("large", "8"), ("large", "999+")])
        for mode, fill, ink in [("light", "#B3261E", "#FFFFFF"), ("dark", "#F2B8B5", "#601410")]:
            tokens = model["themes"][mode]["Badge"]["tokens"]
            self.assertEqual(tokens["container"]["value"], fill)
            self.assertEqual(tokens["ink"]["value"], ink)
        ids = {item["id"] for item in destinations}
        self.assertEqual(len(ids), len(destinations))
        self.assertIn(fields["selected_id"]["default"], ids)
        self.assertFalse(fields["expanded"]["default"])
        self.assertTrue(any(item.get("disabled") for item in destinations))
        for item in destinations:
            self.assertEqual(self.preview.image("NavigationRail", item["icon"])[0], "image/svg+xml")
        for mode, color in [("light", "#E8DEF8"), ("dark", "#4A4458")]:
            self.assertEqual(model["themes"][mode]["NavigationRail"]["tokens"]["active"]["value"], color)

    def test_radio_button_requests_selection(self):
        self.preview = Preview(self.library / "inputs/radio-button/component.yaml", library=self.library)
        spec = self.model()["specs"]["RadioButton"]
        self.assertEqual(spec["accessibility"]["role"], "radio")
        self.assertEqual(spec["accessibility"]["checked"], {"ref": "properties.selected"})
        activate, = (item for item in spec["behavior"]["interactions"] if item["trigger"]["type"] == "activate")
        self.assertEqual(activate["actions"], [{"type": "emit_event", "event": "selected_changed",
                                                "payload": {"selected": True}}])

    def test_time_picker_contract_and_clock_motion(self):
        self.preview = Preview(self.library / "inputs/time-picker/component.yaml", library=self.library)
        model = self.model()
        self.assertIn("ScrollField", model["specs"])
        spec = model["specs"]["TimePicker"]
        props = spec["properties"]
        self.assertEqual(props["variant"]["enum_values"], ["scroll", "dial", "input"])
        self.assertEqual(props["format"]["enum_values"], ["twelve_hour", "twenty_four_hour"])
        self.assertEqual(props["orientation"]["enum_values"], ["vertical", "horizontal"])
        self.assertEqual(set(spec["events"]["time_changed"]["payload"]), {"hour", "minute"})
        self.assertEqual({a["target"]: a["easing"] for a in spec["animations"]},
                         {"hand": "expressive_spatial", "face": "expressive_effects"})
        self.assertTrue(all(a["respect_reduced_motion"] for a in spec["animations"]))

    def test_scroll_field_range_and_sizes(self):
        self.preview = Preview(self.library / "inputs/scroll-field/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["ScrollField"]
        self.assertEqual(spec["accessibility"]["role"], "spinbutton")
        self.assertEqual(spec["behavior"]["state_management"], "controlled")
        self.assertEqual(spec["events"]["value_changed"]["payload"]["value"]["type"], "integer")
        defaults = {name: field["default"] for name, field in spec["properties"].items()}
        self.assertEqual([defaults[k] for k in ("value", "minimum", "maximum", "step", "looping")],
                         [30, 0, 59, 1, False])
        self.assertEqual(spec["structure"]["layout"]["height"], 120)
        widths = {v["name"]: v["overrides"][0]["layout"]["width"] for v in spec["variants"]
                  if v["name"] in ("medium", "large")}
        widths["small"] = spec["structure"]["layout"]["width"]
        self.assertEqual(widths, {"small": 96, "medium": 128, "large": 160})
        for theme, color in [("light", "#FFFFFF"), ("dark", "#0F0D13")]:
            self.assertEqual(model["themes"][theme]["ScrollField"]["tokens"]["surface"]["value"], color)

    def test_slider_range_and_themes(self):
        self.preview = Preview(self.library / "inputs/slider/component.yaml", library=self.library)
        model = self.model()
        spec = model["specs"]["Slider"]
        self.assertEqual(spec["accessibility"]["role"], "slider")
        self.assertEqual(spec["properties"]["variant"]["enum_values"], ["standard", "centered", "range"])
        self.assertEqual(spec["properties"]["variant"]["default"], "standard")
        self.assertEqual(set(spec["events"]["range_changed"]["payload"]), {"start_value", "end_value"})
        routes = {rule["trigger"]["target"] for rule in spec["behavior"]["interactions"]
                  if any(action.get("event") == "range_changed" for action in rule["actions"])}
        self.assertEqual(routes, {"start_handle", "target"})
        indicator, = (node for node in spec["structure"]["children"] if node["id"] == "value_indicator")
        self.assertTrue(indicator["accessibility"]["hidden"])
        self.assertEqual(indicator["layout"]["offset_y"], -46)
        self.assertEqual(indicator["style"]["transform_origin"], "bottom_center")
        self.assertEqual([(animation["duration_ms"], animation["easing"]) for animation in spec["animations"]],
                         [(150, "emphasized_decelerate"), (100, "emphasized_accelerate")])
        for animation in spec["animations"]:
            self.assertEqual(animation["target"], "value_indicator")
            self.assertEqual(set(animation["properties"]), {"style.scale", "style.opacity"})
            self.assertTrue(animation["respect_reduced_motion"])
        for mode, color in [("light", "#322F35"), ("dark", "#E6E0E9")]:
            self.assertEqual(model["themes"][mode]["Slider"]["tokens"]["indicator"]["value"], color)
        self.assertEqual(spec["behavior"]["state_management"], "controlled")
        self.assertEqual(spec["events"]["value_changed"]["payload"]["value"]["type"], "number")
        self.assertEqual([spec["properties"][key]["default"] for key in ("minimum", "maximum", "steps")],
                         [0, 100, 0])
        for mode, color in [("light", "#E8DEF8"), ("dark", "#4A4458")]:
            self.assertEqual(model["themes"][mode]["Slider"]["tokens"]["inactive"]["value"], color)

    def test_text_field_preview_exposes_controlled_input(self):
        self.preview = Preview(self.library / "inputs/text-field/component.yaml", library=self.library)
        spec = self.model()["specs"]["TextField"]
        self.assertEqual(set(spec["properties"]["variant"]["enum_values"]), {"filled", "outlined"})
        self.assertEqual(spec["behavior"]["state_management"], "controlled")
        editor = next(child for child in spec["structure"]["children"][0]["children"] if child["kind"] == "input")
        self.assertEqual(editor["input"]["value"], {"ref": "properties.value"})
        self.assertEqual(editor["input"]["read_only"], {"ref": "properties.read_only"})
        edit = next(rule for rule in spec["behavior"]["interactions"]
                    if rule["trigger"] == {"type": "value_changed", "target": editor["id"]})
        self.assertEqual(edit["actions"], [{"type": "emit_event", "event": "value_changed",
                                            "payload": {"value": {"ref": "event.value"}}}])

    def test_registry_requires_current_schema_version(self):
        registry = self.library / "registry.yaml"
        original = registry.read_text(encoding="utf8")
        for header in ("", 'schema_version: "0.0.0"\n'):
            with self.subTest(header=header):
                registry.write_text(header + "components: []\n", encoding="utf8")
                result = json.loads(self.preview.snapshot()[1])
                self.assertIsNone(result["model"])
                self.assertIn("registry.yaml", result["error"])
                self.assertIn("schema_version", result["error"])
        registry.write_text(original, encoding="utf8")
        self.assertIn("Button", self.model()["specs"])

    def test_standard_library_precedence_and_local_extensions(self):
        local = self.source.parent
        spec = json.loads(self.preview.snapshot()[1])["model"]["specs"]["Button"]
        spec["properties"]["label"]["default"] = "Custom"
        (local / "button.yaml").write_text(json.dumps(spec), encoding="utf8")
        spec["component"]["name"] = "CustomButton"
        (local / "custom.yaml").write_text(json.dumps(spec), encoding="utf8")
        version = spec["component"]["version"]
        (local / "registry.yaml").write_text(
            'schema_version: "1.0.0"\n'
            "components:\n"
            f"  - {{name: Button, path: button.yaml, version: {version}}}\n"
            f"  - {{name: CustomButton, path: custom.yaml, version: {version}}}\n", encoding="utf8")
        self.preview = Preview(self.source)
        self.assertEqual(self.model()["specs"]["Button"]["properties"]["label"]["default"], "Confirm")
        self.preview = Preview(self.source, library=local)
        self.assertEqual(self.model()["specs"]["Button"]["properties"]["label"]["default"], "Custom")
        text = self.source.read_text(encoding="utf8").replace("component: Button", "component: CustomButton")
        self.source.write_text(text, encoding="utf8")
        self.preview = Preview(self.source)
        self.assertIn("CustomButton", self.model()["specs"])
        self.assertEqual(self.preview.image("CustomButton", "@/icons/home.svg")[0], "image/svg+xml")

    def test_image_preview_and_file_watch(self):
        folder = self.library / "media/image"
        self.preview = Preview(folder / "component.yaml")
        default = self.model()["specs"]["Image"]["properties"]["source"]["default"]
        self.assertEqual(default, "@/icons/no-image.svg")
        mime, data = self.preview.image("Image", default)
        self.assertEqual(mime, "image/svg+xml")
        self.assertEqual(data, (SKILL / "assets/icons/no-image.svg").read_bytes())
        self.assertIsNone(self.preview.image("Unknown", default))
        self.assertIsNone(self.preview.image("Image", "@/../assets/icons/no-image.svg"))
        source = "local.svg"
        (folder / source).write_bytes(data)
        self.assertEqual(self.preview.image("Image", source), (mime, data))
        previous = self.preview.snapshot()[0]
        (folder / source).unlink()
        self.assertNotEqual(previous, self.preview.snapshot()[0])
        self.assertIsNone(self.preview.image("Image", source))
        (folder.parent / source).write_bytes(data)
        for path in ("../" + source, str(folder.parent / source), "component.yaml", "https://example.org/a.jpg"):
            self.assertIsNone(self.preview.image("Image", path))
        self.assertIsNone(self.preview.image("Unknown", source))

    def test_bad_save_and_missing_dependency_recover(self):
        original = self.model()
        sheet = self.assets / "styles/stylesheet.yaml"
        text = sheet.read_text(encoding="utf8")
        sheet.write_text("styles: [", encoding="utf8")
        failed = json.loads(self.preview.snapshot()[1])
        self.assertIn("stylesheet.yaml", failed["error"])
        self.assertEqual(original, failed["model"])
        sheet.write_text(text.replace("tokens.yaml", "alternate.yaml"), encoding="utf8")
        self.assertIn("alternate.yaml", json.loads(self.preview.snapshot()[1])["error"])
        shutil.copyfile(sheet.with_name("tokens.yaml"), sheet.with_name("alternate.yaml"))
        self.assertEqual(self.model(), original)

    def test_active_theme_and_tokens_reload(self):
        theme = self.assets / "styles/themes/dark.yaml"
        self.preview = Preview(self.assets / "styles/example/component.yaml", theme=theme)

        def style():
            return self.model()["specs"]["ThemedButton"]["structure"]["style"]

        self.assertEqual(style()["background_color"], "#D0BCFF")
        theme.write_text('name: Custom\ntokens: { accent: "#DECAFF" }\n', encoding="utf8")
        self.assertEqual(style()["background_color"], "#DECAFF")
        tokens = self.assets / "styles/tokens.yaml"
        text = tokens.read_text(encoding="utf8").replace("value: 10 }", "value: 8 }")
        tokens.write_text(text, encoding="utf8")
        self.assertEqual(style()["corner_radius"], 8)

    def test_invalid_first_load_then_repair(self):
        text = self.source.read_text(encoding="utf8")
        self.source.write_text(text.replace("label: { ref:", "typo: { ref:"), encoding="utf8")
        result = json.loads(self.preview.snapshot()[1])
        self.assertIsNone(result["model"])
        self.assertIn("unknown property typo", result["error"])
        self.source.write_text(text, encoding="utf8")
        self.assertEqual(self.model()["root"], "NotificationSettings")
