// Auto-test : node web/lib/letterboxdExport.test.mjs (ZIP fictif, aucune vraie donnée).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { diaryFilm, journalEntries, unzipText, validEntry, yearStats } from "./letterboxdExport.ts";

const zip = readFileSync(new URL("./letterboxd-export.fixture.zip", import.meta.url));
const files = await unzipText(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength));
assert.ok(files["diary.csv"] && files["likes/films.csv"], "fichiers du ZIP lus, sous-dossiers compris");

const s = yearStats(files, 2026);
assert.equal(s.username, "testeur");
assert.equal(s.entries, 3, "le visionnage du 30/12/2025 est exclu");
assert.equal(s.films, 2, "A revu compte pour un film");
assert.equal(s.rewatches, 1);
assert.equal(s.releasedThisYear, 2);
assert.equal(s.average, 4.5);
assert.equal(s.bestStreak, 2);
assert.deepEqual(s.busiest, { date: "2026-01-05", count: 2 });
assert.deepEqual(s.tags, [["ciné", 2], ["train", 1]]);
assert.equal(s.reviewWords, 3, "critique sur deux lignes avec guillemets doublés");
assert.equal(s.watchlistAdded, 1);
assert.equal(s.liked, 1);
assert.equal(yearStats(files, 2020), null, "année sans journal");

// Journal gardé pour le profil Fifty : toutes les années, jamais le texte des critiques.
const journal = journalEntries(files, { "A|2026": { id: 42, p: "/a.jpg" } });
assert.equal(journal.length, 4, "les quatre séances, 2025 comprise");
assert.deepEqual(journal[0], { n: "A", y: 2026, d: "2026-01-05", w: "2026-01-04", r: 4, rw: false, u: "https://boxd.it/a", c: 3, id: 42, p: "/a.jpg" });
assert.equal(journal[2].rw, true);
assert.equal(journal[3].id, null);
assert.ok(!JSON.stringify(journal).includes("Deux"), "aucun mot de la critique");
const film = diaryFilm({ ...journal[2], r: 4.5 });
assert.equal(film.rss_title, "A, 2026 - ★★★★½");
assert.equal(film.letterboxd_slug, "tmdb-42");
assert.equal(diaryFilm(journal[3]).letterboxd_slug, "lbx-d");
assert.equal(film.logged_hour, null, "pas d'heure inventée");
assert.ok(!validEntry({ ...journal[0], u: "https://evil.example/a" }));
assert.ok(!validEntry({ ...journal[0], r: 4.3 }));
assert.ok(!validEntry({ ...journal[0], d: "2026-1-5" }));
console.log("OK");
