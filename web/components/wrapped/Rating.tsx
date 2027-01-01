import { fr2, Module } from "./Module";

const STAR = "M50 4L60.6 35.4L93.8 35.8L67.1 55.6L77 87.2L50 68L23 87.2L32.9 55.6L6.2 35.8L39.4 35.4Z";

function Stars({ className }: { className: string }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 500 92">
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={STAR} transform={`translate(${i * 100})`} />
      ))}
    </svg>
  );
}

export default function Rating({ average, ratedCount, filmsCount }: { average?: number | null; ratedCount?: number | null; filmsCount: number }) {
  if (typeof average !== "number" || !Number.isFinite(average)) {
    return (
      <Module tone="a" label="Note moyenne">
        <h2 className="h2s">Note moyenne</h2>
        <p className="lead">Pas encore de film noté.</p>
      </Module>
    );
  }
  const value = Math.max(0, Math.min(5, average));
  return (
    <Module tone="a" label="Note moyenne">
      <h2 className="h2s">Note moyenne</h2>
      <p className="rateTop">
        <span className="big rateBig">{fr2(value)}</span> <span className="rateOn">sur 5</span>
      </p>
      <div className="stars">
        <Stars className="starsOff" />
        <div className="starsClip" style={{ clipPath: `inset(0 ${100 * (1 - value / 5)}% 0 0)` }}>
          <div className="a-open">
            <Stars className="starsOn" />
          </div>
        </div>
      </div>
      <p className="lead">{ratedCount ? `Sur tes ${ratedCount} films notés.` : `Sur tes ${filmsCount} derniers films.`}</p>
    </Module>
  );
}
