// Auto-test : node web/lib/letterboxdExport.test.mjs (ZIP fictif, aucune vraie donnée).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unzipText, yearStats } from "./letterboxdExport.ts";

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
console.log("OK");
