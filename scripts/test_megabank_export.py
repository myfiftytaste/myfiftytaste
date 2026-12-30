"""Films de l'export (slug synthétique) retrouvés dans la Megabank, et profil sans aucune vue connue (30/12/2026)."""
import json
import tempfile
from collections import defaultdict
from pathlib import Path

import build_user_wrapped as module
import validate_display_profile as validation

by_film = defaultdict(list)
for record in module.load_megabank_index()[0].values():
    by_film[module.normalize(str(record.get("title") or ""))].append(record)


def slug(title, year, *directors):
    found = module.megabank_from_export({"film_title": title, "year": year}, list(directors), by_film)
    return found and found["letterboxd_slug"]


assert slug("Brokeback Mountain", 2005, "Ang Lee") == "brokeback-mountain"
assert slug("Cléo from 5 to 7", 1962, "Agnès Varda") == "cleo-from-5-to-7"
assert slug("Wuthering Heights", 2011, "Andrea Arnold") == "wuthering-heights-2011"
assert slug("Wuthering Heights", 2026, "Emerald Fennell") is None  # remake absent de la Megabank
assert slug("The Housemaid", 2025, "Paul Feig") is None  # pas le film coréen de 1960
assert slug("Brokeback Mountain", 2005) is None  # cinéaste inconnu : rien n'est deviné

# Validation : les deux cases vides passent, une seule non.
film = {"title": "A", "slug": "a", "director": None, "directors": [], "poster_status": "missing", "poster_source": None}
with tempfile.TemporaryDirectory() as folder:
    validation.OUTPUT_DIR = Path(folder)

    def highlight_errors(**empty):
        highlights = {key: film for key in validation.FILM_HIGHLIGHT_KEYS} | empty
        (Path(folder) / "x_display_profile.json").write_text(json.dumps({"highlights": highlights}), encoding="utf-8")
        return [e for e in validation.validate("x") if "highlights" in e]

    assert highlight_errors() == []
    assert highlight_errors(most_niche=None, most_mainstream=None) == []
    assert highlight_errors(most_niche=None) == ["Missing or invalid highlights.most_niche"]
print("test_megabank_export OK")
