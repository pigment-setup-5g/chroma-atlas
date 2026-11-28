#!/usr/bin/env python3
"""
Chroma Atlas — Zero-Dependency Scholar CLI for Historical Pigments.
Maintained by Sienna (Atelier Chromatica).
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from collections import Counter
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT_DIR / "data" / "pigments.json"


def load_pigments(path: Path = DATA_PATH) -> list[dict]:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _clamp(val: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, val))


def _srgb_to_linear(channel: int) -> float:
    s = channel / 255.0
    return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4


def _linear_to_srgb(lin: float) -> int:
    v = _clamp(lin, 0.0, 1.0)
    s = 12.92 * v if v <= 0.0031308 else 1.055 * (v ** (1.0 / 2.4)) - 0.055
    return round(_clamp(s * 255.0, 0.0, 255.0))


def _reflectance_to_ks(r: float) -> float:
    c = _clamp(r, 0.006, 0.995)
    return ((1.0 - c) ** 2) / (2.0 * c)


def _ks_to_reflectance(ks: float) -> float:
    safe = max(0.0, ks)
    return _clamp(1.0 + safe - math.sqrt(safe * safe + 2.0 * safe), 0.0, 1.0)


def mix_hex_kubelka_munk(hex_a: str, hex_b: str, weight_a: float = 0.5) -> str:
    wa = _clamp(weight_a, 0.0, 1.0)
    wb = 1.0 - wa
    ra, ga, ba = (int(hex_a.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
    rb, gb, bb = (int(hex_b.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))

    ks_r = wa * _reflectance_to_ks(_srgb_to_linear(ra)) + wb * _reflectance_to_ks(_srgb_to_linear(rb))
    ks_g = wa * _reflectance_to_ks(_srgb_to_linear(ga)) + wb * _reflectance_to_ks(_srgb_to_linear(gb))
    ks_b = wa * _reflectance_to_ks(_srgb_to_linear(ba)) + wb * _reflectance_to_ks(_srgb_to_linear(bb))

    out_r = _linear_to_srgb(_ks_to_reflectance(ks_r))
    out_g = _linear_to_srgb(_ks_to_reflectance(ks_g))
    out_b = _linear_to_srgb(_ks_to_reflectance(ks_b))
    return f"#{out_r:02X}{out_g:02X}{out_b:02X}"


def check_pair_compatibility(pig_a: dict, pig_b: dict) -> list[str]:
    notes: list[str] = []
    pair = [pig_a, pig_b]
    sulfurs = [p for p in pair if p.get("sulfurBearing") and p["id"] != "ultramarine"]
    coppers = [p for p in pair if p.get("heavyMetal") == "copper"]
    if sulfurs and coppers:
        notes.append(
            f"DANGER: Sulfide-copper blackening between {sulfurs[0]['name']} and {coppers[0]['name']} (forms dark CuS)."
        )
    if any(p["id"] == "verdigris" for p in pair):
        notes.append("WARN: Verdigris can corrode parchment & paper fibers over time.")
    if any(p.get("toxicity") == "Hazardous" for p in pair):
        haz = ", ".join(p["name"] for p in pair if p.get("toxicity") == "Hazardous")
        notes.append(f"TOXICITY: {haz} contains hazardous arsenic/mercury compounds.")
    if not notes:
        notes.append("SAFE: No destructive sulfide-copper or acid-corrosion incompatibilities detected.")
    return notes


def cmd_list(pigments: list[dict], args: argparse.Namespace) -> int:
    rows = pigments
    if args.family:
        rows = [p for p in rows if p["family"].lower() == args.family.lower()]
    if args.category:
        rows = [p for p in rows if p["category"].lower() == args.category.lower()]
    for p in rows:
        print(f"{p['id']:16} | {p['eraLabel']:13} | {p['hex']} | {p['name']} ({p['zhName']})")
    print(f"\nTotal displayed: {len(rows)} pigment(s).")
    return 0


def cmd_show(pigments: list[dict], args: argparse.Namespace) -> int:
    match = next((p for p in pigments if p["id"] == args.id), None)
    if not match:
        print(f"Error: pigment '{args.id}' not found.", file=sys.stderr)
        return 1
    print(f"=== {match['name']} / {match['zhName']} ({match['eraLabel']}) ===")
    print(f"Color:       {match['hex']} [{match['family']} / {match['category']}]")
    print(f"Formula:     {match['chemicalFormula']}")
    print(f"Provenance:  {match['origin']['place']} ({match['origin']['region']})")
    print(f"Rarity:      {'★' * match['rarity']}{'☆' * (5 - match['rarity'])}")
    print(f"Toxicity:    {match['toxicity']} — {match['toxicityNote']}")
    print(f"Masterwork:  {match['masterwork']}")
    print(f"\nHistory:\n  {match['story']}")
    print(f"\nWorkshop Recipe:\n  {match['recipeNote']}")
    print("\nTrade Destinations:")
    for d in match["destinations"]:
        print(f"  - {d['place']} [{d['routeType']}]: {d['note']}")
    return 0


def cmd_search(pigments: list[dict], args: argparse.Namespace) -> int:
    q = args.query.lower()
    hits = []
    for p in pigments:
        blob = " ".join(
            [
                p["id"],
                p["name"],
                p["zhName"],
                p["family"],
                p["category"],
                p["chemicalFormula"],
                p["origin"]["place"],
                p["story"],
                p["zhStory"],
                p["masterwork"],
            ]
        ).lower()
        if q in blob:
            hits.append(p)
    for p in hits:
        print(f"{p['id']:16} | {p['eraLabel']:13} | {p['name']} ({p['zhName']})")
    print(f"\nMatches: {len(hits)}")
    return 0


def cmd_mix(pigments: list[dict], args: argparse.Namespace) -> int:
    by_id = {p["id"]: p for p in pigments}
    if args.id_a not in by_id or args.id_b not in by_id:
        missing = [i for i in (args.id_a, args.id_b) if i not in by_id]
        print(f"Error: unknown pigment id(s): {', '.join(missing)}", file=sys.stderr)
        return 1
    pa, pb = by_id[args.id_a], by_id[args.id_b]
    blended = mix_hex_kubelka_munk(pa["hex"], pb["hex"], args.ratio)
    pct_a = round(args.ratio * 100)
    pct_b = 100 - pct_a
    print(f"Mulling Slab Blend: {pct_a}% {pa['name']} ({pa['hex']}) + {pct_b}% {pb['name']} ({pb['hex']})")
    print(f"Result Hex (Kubelka-Munk): {blended}")
    print("Conservation Notes:")
    for note in check_pair_compatibility(pa, pb):
        print(f"  * {note}")
    return 0


def cmd_stats(pigments: list[dict], _args: argparse.Namespace) -> int:
    cats = Counter(p["category"] for p in pigments)
    fams = Counter(p["family"] for p in pigments)
    tox = Counter(p["toxicity"] for p in pigments)
    span_min = min(p["year"] for p in pigments)
    span_max = max(p["year"] for p in pigments)
    print(f"Chroma Atlas Dataset Statistics ({len(pigments)} pigments)")
    print(f"Chronological Span: {span_min} to {span_max} CE")
    print(f"Categories:         {dict(cats)}")
    print(f"Color Families:     {dict(fams)}")
    print(f"Toxicity Tiers:     {dict(tox)}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="chroma_cli",
        description="Chroma Atlas — Scholar CLI for historical pigments and conservation chemistry.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_list = sub.add_parser("list", help="List pigments")
    p_list.add_argument("--family", help="Filter by color family (e.g. Blue, Red)")
    p_list.add_argument("--category", help="Filter by category (Mineral, Synthetic, Organic, Earth)")

    p_show = sub.add_parser("show", help="Show detailed pigment dossier")
    p_show.add_argument("id", help="Pigment id (e.g. ultramarine)")

    p_search = sub.add_parser("search", help="Search pigments by keyword")
    p_search.add_argument("query", help="Search query")

    p_mix = sub.add_parser("mix", help="Simulate subtractive blend & check compatibility")
    p_mix.add_argument("id_a", help="First pigment id")
    p_mix.add_argument("id_b", help="Second pigment id")
    p_mix.add_argument("--ratio", type=float, default=0.5, help="Weight of first pigment (0..1)")

    sub.add_parser("stats", help="Print dataset summary statistics")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    pigments = load_pigments()
    dispatch = {
        "list": cmd_list,
        "show": cmd_show,
        "search": cmd_search,
        "mix": cmd_mix,
        "stats": cmd_stats,
    }
    return dispatch[args.command](pigments, args)


if __name__ == "__main__":
    raise SystemExit(main())
