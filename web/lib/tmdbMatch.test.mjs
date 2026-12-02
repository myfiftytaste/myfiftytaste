// Auto-test : node web/lib/tmdbMatch.test.mjs (sans réseau : fetch simulé).
import assert from "node:assert/strict";
import { compact, findTmdbId, similarity } from "./tmdbMatch.ts";

// Mêmes valeurs que difflib.SequenceMatcher(None, a, b).ratio() côté Python.
for (const [a, b, ref] of [
  ["glass onion", "glass onion a knives out mystery", 0.511628],
  ["estomago a gastronomic story", "est mago", 0.388889],
  ["the menu", "menu", 0.666667],
  ["neo tokyo", "neo tokyo", 1],
  ["abcd", "bcda", 0.75],
  ["fireworks", "hana bi", 0.125],
]) assert.ok(Math.abs(similarity(a, b) - ref) < 1e-5, `${a} / ${b}`);
assert.equal(compact("Estômago: A Story"), "estomagoastory");

const answer = (results) => { globalThis.fetch = async () => ({ ok: true, json: async () => ({ results }) }); };
answer([{ id: 1, title: "Aftersun", release_date: "2022-10-21", vote_count: 3000 }, { id: 2, title: "Aftersun", release_date: "2022-01-01", vote_count: 4 }]);
assert.equal(await findTmdbId("Aftersun", 2022, "k"), 1, "homonymes : la notoriété tranche à 10 fois plus de votes");
answer([{ id: 1, title: "Fireworks", release_date: "1997-01-01", vote_count: 831 }, { id: 2, title: "Fireworks", release_date: "1997-05-01", vote_count: 251 }]);
assert.equal(await findTmdbId("Fireworks", 1997, "k"), null, "écart trop faible : ambigu, pas de devinette");
answer([{ id: 7, title: "Glass Onion: A Knives Out Mystery", release_date: "2022-11-23", vote_count: 7459 }]);
assert.equal(await findTmdbId("Glass Onion", 2022, "k"), 7, "sous-titre TMDB");
answer([{ id: 9, title: "Junk Head", release_date: "2021-03-26", vote_count: 300 }]);
assert.equal(await findTmdbId("Junk Head", 2017, "k"), null, "4 ans d'écart : refusé");
console.log("OK");
