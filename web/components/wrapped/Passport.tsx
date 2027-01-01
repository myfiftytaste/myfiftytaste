"use client";

import worldTopology from "world-atlas/countries-110m.json";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { iso2ToNumeric } from "../../lib/isoNumeric";
import { countryFr, countryIso2 } from "../../lib/labelsFr";
import { usePinned } from "../../lib/usePinned";
import { FilmSheet, Module, type FilmRef } from "./Module";

type Country = { name: string; iso2: string | null; count: number; films?: FilmRef[] };
type Shape = { id?: string | number; type: "Feature"; geometry?: GeoJSON.Geometry };

const topology = worldTopology as unknown as { objects: { countries: unknown } };
const shapes = (feature(topology as never, topology.objects.countries as never) as unknown as { features: Shape[] }).features.filter(
  (shape) => shape.id !== "010" && shape.geometry,
);
const projection = geoNaturalEarth1().fitSize([960, 470], { type: "FeatureCollection", features: shapes as GeoJSON.Feature[] });
const path = geoPath(projection);
const round = (d: string) => d.replace(/-?\d+\.\d+/g, (n) => String(Number(Number(n).toFixed(1))));
const land = new Map(
  shapes.map((shape) => {
    const geo = shape as GeoJSON.Feature;
    return [String(shape.id ?? "").padStart(3, "0"), { d: round(path(geo) ?? ""), area: path.area(geo), center: path.centroid(geo) }] as const;
  }),
);
const landPaths = Array.from(land.entries());

// Territoires sans forme dans world-atlas 110m : un point, à leurs coordonnées (longitude, latitude).
const POINTS: Record<string, [number, number]> = {
  HK: [114.2, 22.3], MO: [113.5, 22.2], SG: [103.8, 1.35], MT: [14.4, 35.9], MC: [7.4, 43.7], LI: [9.55, 47.15], AD: [1.55, 42.55],
  SM: [12.45, 43.95], VA: [12.45, 41.9], BH: [50.55, 26.05], MU: [57.55, -20.3], CV: [-23.6, 15.1], MV: [73.5, 3.2], BB: [-59.55, 13.2],
  GP: [-61.55, 16.25], MQ: [-61, 14.65], RE: [55.5, -21.1], WS: [-172.1, -13.75], KM: [43.3, -11.7], SC: [55.45, -4.65], ST: [6.6, 0.2],
  PF: [-149.5, -17.65], GF: [-53, 4], LC: [-61, 13.9], AG: [-61.8, 17.1], TO: [-175.2, -21.2], KI: [173, 1.4], AW: [-70, 12.5],
};
// Trop petit à l'écran pour être visé : un point posé dessus.
const TINY = 22;

const level = (count: number) => (count === 1 ? 1 : count < 6 ? 2 : 3);

export default function Passport({ countries = [], filmsCount }: { countries?: Country[]; filmsCount: number }) {
  const area = useRef<HTMLDivElement | null>(null);
  const [pinned, setPinned] = usePinned(area);
  const [hovered, setHovered] = useState<string | null>(null);
  const [europe, setEurope] = useState(false);
  const [showSingles, setShowSingles] = useState(false);

  const entries = useMemo(
    () =>
      countries.map((country) => {
        const iso = countryIso2(country.name, country.iso2);
        const id = iso ? iso2ToNumeric[iso] : undefined;
        const shape = id ? land.get(id) : undefined;
        const spot = shape ? (shape.area < TINY ? shape.center : null) : iso && POINTS[iso] ? projection(POINTS[iso]) : null;
        return { ...country, label: countryFr(country.name, iso), id, d: shape && !spot ? shape.d : null, spot };
      }),
    [countries],
  );
  if (entries.length === 0) return null;

  const key = pinned ?? hovered;
  const current = entries.find((entry) => entry.name === key) ?? entries[0];
  const onMap = new Set(entries.filter((entry) => entry.d).map((entry) => entry.id));
  const several = entries.filter((entry) => entry.count > 1);
  const singles = entries.filter((entry) => entry.count === 1);
  const chips = several.length === 0 || showSingles ? [...several, ...singles] : several;

  const handlers = (name: string) => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse") setHovered(name);
    },
    onClick: () => {
      setHovered(name);
      setPinned(name);
    },
  });

  return (
    <Module tone="p" label="Le Passeport" track="passeport" innerRef={area}>
      <h2>Le Passeport</h2>
      <p className="modSub">
        {entries.length} pays dans tes {filmsCount} films.{entries.length > 1 ? " Choisis-en un pour voir lesquels." : ""}
      </p>
      <div className="chips" role="group" aria-label="Zoom de la carte">
        <button type="button" className="chip" aria-pressed={!europe} onClick={() => setEurope(false)}>
          Monde
        </button>
        <button type="button" className="chip" aria-pressed={europe} onClick={() => setEurope(true)}>
          Europe
        </button>
      </div>
      <svg className={`mapSvg${europe ? " mapEurope" : ""}`} viewBox="50 4 850 420" role="img" aria-label="Carte des pays de production de tes films">
        <g className="mapMove">
          <path className="mapLand" d={landPaths.filter(([id]) => !onMap.has(id)).map(([, shape]) => shape.d).join("")} />
          {entries.map((entry, i) => {
            const props = {
              className: `mapCountry mapLevel${level(entry.count)}${entry === current ? " mapOn" : ""} a-pop`,
              style: { "--d": `${0.1 + Math.min(i, 14) * 0.08}s` } as CSSProperties,
              ...handlers(entry.name),
            };
            if (entry.d) return <path key={entry.name} d={entry.d} {...props} />;
            return entry.spot ? <circle key={entry.name} cx={entry.spot[0]} cy={entry.spot[1]} r="5" {...props} /> : null;
          })}
        </g>
      </svg>
      <p className="mapLegend">
        <span className="mapLevel1">1 film</span>
        <span className="mapLevel2">2 à 5</span>
        <span className="mapLevel3">6 et plus</span>
      </p>
      <FilmSheet key={current.name} name={current.label} count={current.count} films={current.films ?? []} />
      <div className="chips mapChips">
        {chips.map((entry) => (
          <button key={entry.name} type="button" className="chip chipSmall" aria-pressed={entry === current} {...handlers(entry.name)}>
            {entry.label}
            {entry.count > 1 ? ` ${entry.count}` : ""}
          </button>
        ))}
      </div>
      {several.length && singles.length ? (
        <button type="button" className="linkButton" aria-expanded={showSingles} onClick={() => setShowSingles(!showSingles)}>
          {showSingles ? "Réduire" : `Et ${singles.length} pays à 1 film`}
        </button>
      ) : null}
    </Module>
  );
}
