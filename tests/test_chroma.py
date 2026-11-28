import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import chroma_cli  # noqa: E402

HEX_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")
REQUIRED_KEYS = {
    "id",
    "name",
    "zhName",
    "eraLabel",
    "year",
    "hex",
    "secondaryHex",
    "family",
    "category",
    "origin",
    "destinations",
    "chemicalFormula",
    "mineralSource",
    "rarity",
    "toxicity",
    "toxicityNote",
    "sulfurBearing",
    "heavyMetal",
    "masterwork",
    "story",
    "zhStory",
    "recipeNote",
}


class TestChromaAtlas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pigments = chroma_cli.load_pigments()
        cls.by_id = {p["id"]: p for p in cls.pigments}

    def test_dataset_count_and_schema(self):
        self.assertGreaterEqual(len(self.pigments), 18)
        ids = [p["id"] for p in self.pigments]
        self.assertEqual(len(ids), len(set(ids)), "Duplicate pigment IDs found")

        for p in self.pigments:
            self.assertTrue(REQUIRED_KEYS.issubset(p.keys()), f"Missing keys in {p.get('id')}")
            self.assertRegex(p["hex"], HEX_RE, f"Invalid hex in {p['id']}")
            self.assertRegex(p["secondaryHex"], HEX_RE, f"Invalid secondaryHex in {p['id']}")
            self.assertIn(p["category"], {"Mineral", "Synthetic", "Organic", "Earth"})
            self.assertIn(p["toxicity"], {"Benign", "Moderate", "Hazardous"})
            self.assertIn(p["rarity"], {1, 2, 3, 4, 5})
            self.assertTrue(-90 <= p["origin"]["lat"] <= 90)
            self.assertTrue(-180 <= p["origin"]["lon"] <= 180)
            self.assertGreaterEqual(len(p["destinations"]), 1)
            for dest in p["destinations"]:
                self.assertTrue(-90 <= dest["lat"] <= 90)
                self.assertTrue(-180 <= dest["lon"] <= 180)

    def test_js_data_parity_with_json(self):
        js_text = (ROOT / "js" / "pigment-data.js").read_text(encoding="utf-8")
        marker = "export const PIGMENTS = "
        self.assertIn(marker, js_text)
        payload = js_text.split(marker, 1)[1].rstrip().rstrip(";")
        js_data = json.loads(payload)
        self.assertEqual(js_data, self.pigments)

    def test_kubelka_munk_subtractive_green(self):
        prussian = self.by_id["prussian-blue"]["hex"]
        indian_y = self.by_id["indian-yellow"]["hex"]
        blended = chroma_cli.mix_hex_kubelka_munk(prussian, indian_y, 0.5)
        r = int(blended[1:3], 16)
        g = int(blended[3:5], 16)
        b = int(blended[5:7], 16)
        self.assertGreater(g, r, f"Expected green dominance in {blended}")
        self.assertGreater(g, b, f"Expected green dominance over blue in {blended}")

    def test_sulfide_copper_compatibility_warning(self):
        notes = chroma_cli.check_pair_compatibility(
            self.by_id["orpiment"], self.by_id["verdigris"]
        )
        self.assertTrue(any("Sulfide-copper blackening" in n for n in notes))

        safe_notes = chroma_cli.check_pair_compatibility(
            self.by_id["raw-sienna"], self.by_id["pine-soot-ink"]
        )
        self.assertTrue(any(n.startswith("SAFE:") for n in safe_notes))

    def test_cli_commands_succeed(self):
        for args in (["stats"], ["list", "--family", "Blue"], ["show", "ultramarine"], ["mix", "orpiment", "verdigris"]):
            proc = subprocess.run(
                [sys.executable, str(ROOT / "scripts" / "chroma_cli.py"), *args],
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertTrue(proc.stdout.strip())


if __name__ == "__main__":
    unittest.main()
