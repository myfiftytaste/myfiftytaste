"""Index compact Megabank -> moyenne et vues Letterboxd, pour le wrapped 2026 (web/data/megabank-community.json).

Clé « titre normalisé|année » quand le slug Letterboxd porte l'année, « titre normalisé| » pour un slug sans année
(premier film de ce titre ; la route ne l'accepte que pour un film de 2012 ou avant, risque d'homonyme).
Usage : python scripts/build_megabank_community_index.py
"""
from __future__ import annotations

import json
import math
import re
import unicodedata
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent


def norm(value: str) -> str:
    text = unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "", text)


def main() -> None:
    megabank = json.loads((BASE / "data/processed/megabank_clean.json").read_text(encoding="utf-8"))
    index: dict[str, list | None] = {}
    for film in megabank:
        avg, watches = film.get("average_rating"), film.get("watches")
        if not isinstance(avg, (int, float)) or math.isnan(avg):
            avg = None
        if not isinstance(watches, (int, float)) or math.isnan(watches):
            watches = None
        if avg is None and watches is None:
            continue
        found = re.search(r"-(\d{4})$", film["letterboxd_slug"])
        key = f"{norm(film['title'])}|{found.group(1) if found else ''}"
        # Deux films sur la même clé : on ne tranche pas.
        index[key] = None if key in index else [round(avg, 2) if avg else None, int(watches) if watches else None]
    clean = {k: v for k, v in index.items() if v}
    out = BASE / "web/data/megabank-community.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(clean, separators=(",", ":")), encoding="utf-8")
    print(f"{len(clean)} films -> {out}")


if __name__ == "__main__":
    main()
