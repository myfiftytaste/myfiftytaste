"""Identité d'une entrée de journal, commune au RSS, au cache et à l'export Letterboxd.

Même règle que web/lib/diaryIdentity.ts (à garder alignés) :
- même film : même identifiant TMDB si les deux en ont un, sinon même titre normalisé et même année ;
- même séance : même film et même date de visionnage si les deux en ont une, sinon dates de log
  à un jour près (l'export donne une date sans heure ni fuseau).
"""
from __future__ import annotations

import re
import unicodedata
from datetime import date
from typing import Any, Optional

_TAIL = re.compile(r",\s*\d{4}(\s*-\s*.*)?$")  # « Titre, 2022 - ★★★★ » -> « Titre »


def normalize(text: Optional[str]) -> str:
    s = unicodedata.normalize("NFKD", text or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def title_key(it: dict[str, Any]) -> Optional[str]:
    title = it.get("film_title") or _TAIL.sub("", it.get("rss_title") or "")
    norm = normalize(title)
    return f"{norm}|{it.get('year') or ''}" if norm else None


def _tmdb(it: dict[str, Any]) -> Optional[str]:
    value = it.get("rss_tmdb_id")
    return str(value) if value not in (None, "") else None


def film_keys(it: dict[str, Any]) -> list[str]:
    """Clés de rangement : deux entrées du même film (same_film) en partagent toujours au moins une."""
    keys = [f"tmdb:{_tmdb(it)}", f"slug:{it.get('letterboxd_slug')}", f"title:{title_key(it)}"]
    return [k for k in keys if not k.endswith(":None")]


def same_film(a: dict[str, Any], b: dict[str, Any]) -> bool:
    ta, tb = _tmdb(a), _tmdb(b)
    if ta and tb:
        return ta == tb
    sa, sb = a.get("letterboxd_slug"), b.get("letterboxd_slug")
    if sa and sa == sb:
        return True
    ka, kb = title_key(a), title_key(b)
    return ka is not None and ka == kb


def _day(value: Any) -> Optional[date]:
    try:
        return date.fromisoformat(str(value)[:10]) if value else None
    except ValueError:
        return None


def same_session(a: dict[str, Any], b: dict[str, Any]) -> bool:
    if not same_film(a, b):
        return False
    wa, wb = _day(a.get("watched_date")), _day(b.get("watched_date"))
    if wa and wb:
        return wa == wb
    la, lb = _day(a.get("logged_at_iso")), _day(b.get("logged_at_iso"))
    return bool(la and lb and abs((la - lb).days) <= 1)


def rss_doubles(rows: list[dict[str, Any]]) -> list[str]:
    """Clés des lignes export/cache qui sont la même séance qu'une ligne du RSS (scripts/diary_identity.py)."""
    by: dict[str, list[dict[str, Any]]] = {}
    for r in rows:
        if r["source"] == "rss":
            for k in film_keys(r["film"]):
                by.setdefault(k, []).append(r["film"])
    return [
        r["entry_key"] for r in rows
        if r["source"] != "rss" and any(same_session(r["film"], f) for k in film_keys(r["film"]) for f in by.get(k, []))
    ]
