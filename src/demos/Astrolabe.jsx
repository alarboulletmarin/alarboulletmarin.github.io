// Live re-creation of Astrolabe (Rust + GPUI): the Activity page and the heat map. Palette from
// src/ui/theme.rs, layout and labels from src/views/{activity,heatmap}.rs. All data is made up
// (astrolabe-data.js). No timers, no animation: everything is event-driven.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ACTIVITY as A, CONTOURS, LABELS, LAKE, MAX_HR, ROADS, TOWN, TRACKS } from './astrolabe-data.js';

const SANS = "'IBM Plex Sans', sans-serif";
const MONO = "'IBM Plex Mono', monospace";

const mix = (a, b, t) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
};
const palette = (dark) => {
  const [bg, text, dim, accent, panel, border] = dark
    ? ['#1b1a19', '#e4e0da', '#77716a', '#e0926b', '#161514', '#3a3735']
    : ['#fbfaf8', '#26231f', '#a8a29a', '#b4532a', '#f1eeea', '#e2ddd6'];
  return {
    dark, bg, text, dim, accent, panel, border, soft: mix(text, dim, 0.45), sel: mix(accent, bg, 0.2),
    red: dark ? '#df8f8f' : '#8e2929',
    // Map tiles in the theme's greys.
    land: dark ? '#262523' : '#ebe9e6', water: dark ? '#121211' : '#d3d3d2', town: dark ? '#2d2c2a' : '#e1dfdc',
    line: dark ? '#393734' : '#d6d2cc', road: dark ? '#45423e' : '#ffffff',
  };
};

const T = {
  fr: {
    views: ['Activité', 'Carte de chaleur'], made: 'données inventées', name: 'Crête du Mont Veyrier', sport: 'Trail', date: 'samedi 14 novembre 2026 · 09:10',
    distance: 'Distance', time: 'Durée', pace: 'Allure', gain: 'Dénivelé', ahr: 'FC moyenne', cal: 'Calories', profile: 'Profil', hr: 'Fréquence cardiaque', hrS: 'FC', alt: 'Altitude',
    perKm: 'Par kilomètre', dplus: 'D+', zones: 'Zones de FC', zonesNote: `en % de la FC max observée, ${MAX_HR} bpm`, map: 'Carte de la trace',
    hint: 'Glissez sur la trace ou les courbes ; flèches gauche et droite au clavier', cursor: 'Position le long de la sortie',
    heat: 'Carte de chaleur', outings: 'sorties avec une trace', sports: 'Sports', filter: ['Tous', 'Course', 'Trail', 'Vélo'], one: 'un passage', most: 'le plus de passages', loc: 'fr-FR',
  },
  en: {
    views: ['Activity', 'Heatmap'], made: 'made-up data', name: 'Mont Veyrier ridge', sport: 'Trail', date: 'Saturday, November 14, 2026 · 09:10',
    distance: 'Distance', time: 'Time', pace: 'Pace', gain: 'Elevation', ahr: 'Average HR', cal: 'Calories', profile: 'Profile', hr: 'Heart rate', hrS: 'HR', alt: 'Altitude',
    perKm: 'Per kilometre', dplus: 'Gain', zones: 'HR zones', zonesNote: `as % of observed max HR, ${MAX_HR} bpm`, map: 'Map of the track',
    hint: 'Drag on the track or the curves; left and right arrows on the keyboard', cursor: 'Position along the outing',
    heat: 'Heatmap', outings: 'outings with a track', sports: 'Sports', filter: ['All', 'Run', 'Trail', 'Bike'], one: 'one pass', most: 'most passes', loc: 'en-GB',
  },
};

const num = (t, v, d = 0) => v.toLocaleString(t.loc, { minimumFractionDigits: d, maximumFractionDigits: d });
const clock = (s) => {
  const n = Math.round(s), h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60, two = (v) => String(v).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(n % 60)}` : `${m}:${two(n % 60)}`;
};

// Size of an element, so charts and maps are drawn in real pixels whatever room they get.
function useSize(w, h) {
  const ref = useRef(null);
  const [size, set] = useState({ w, h });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const o = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width > 0 && height > 0) set({ w: width, h: height });
    });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, size];
}

const path = (pts, P, close) => 'M' + pts.map((q) => P(q).map((v) => v.toFixed(1)).join(',')).join('L') + (close ? 'Z' : '');

// Fits `pts` (km) in a w × h box, `pad` = [top, right, bottom, left] px.
const projector = (pts, w, h, [pt, pr, pb, pl]) => {
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.max(1, Math.min((w - pl - pr) / (x1 - x0), (h - pt - pb) / (y1 - y0)));
  const ox = pl + (w - pl - pr - (x1 - x0) * s) / 2 - x0 * s, oy = pt + (h - pt - pb - (y1 - y0) * s) / 2 - y0 * s;
  return ([x, y]) => [x * s + ox, y * s + oy];
};

const Terrain = ({ p, P }) => {
  const d = useMemo(() => ({
    rings: CONTOURS.map((c) => path(c, P, true)).join(''), lake: path(LAKE, P, true), town: path(TOWN, P, true), roads: ROADS.map((r) => path(r, P)).join(''),
  }), [P]);
  return (
    <g>
      <rect width="100%" height="100%" fill={p.land} />
      <path d={d.town} fill={p.town} />
      <path d={d.rings} fill={p.dark ? '#ffffff' : '#000000'} fillOpacity="0.008" stroke={p.line} strokeWidth="0.8" />
      <path d={d.roads} fill="none" stroke={p.road} strokeWidth="2" strokeLinejoin="round" />
      <path d={d.lake} fill={p.water} stroke={p.line} strokeWidth="1" />
      {LABELS.map((l) => {
        const [x, y] = P(l.at);
        return <text key={l.fr} x={x} y={y} textAnchor="middle" fontSize={l.town ? 12 : 10.5} fontStyle={l.water ? 'italic' : undefined} fontWeight={l.town ? 600 : 400}
          fill={p.soft} stroke={l.water ? p.water : p.land} strokeWidth="3" paintOrder="stroke">{l.fr}</text>;
      })}
    </g>
  );
};

const mapBox = (p, extra) => ({ position: 'relative', borderRadius: 8, overflow: 'hidden', background: p.land, minWidth: 0, ...extra });
const fillSvg = { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', fontFamily: SANS };
const Dot = ({ at, r, fill, ring }) => <circle cx={at[0]} cy={at[1]} r={r} fill={fill} stroke={ring} strokeWidth="2" />;

export default function AstrolabeDemo({ dark, wide, lang }) {
  const p = useMemo(() => palette(dark), [dark]);
  const t = T[lang] || T.en;
  const [view, setView] = useState(0);

  const switcher = (
    <div role="group" aria-label="Astrolabe" style={{ display: 'flex', gap: 2, padding: 2, border: `1px solid ${p.border}`, borderRadius: 8, flex: wide ? '0 0 auto' : undefined }}>
      {t.views.map((v, i) => <Chip key={v} p={p} wide={wide} on={view === i} onClick={() => setView(i)}>{v}</Chip>)}
    </div>
  );

  return (
    <div style={{ flex: wide ? '1 1 auto' : 'none', minHeight: wide ? 540 : 0, maxHeight: wide ? 720 : undefined, minWidth: 0, display: 'flex', flexDirection: 'column', gap: wide ? 8 : 12,
      marginTop: 8, padding: wide ? '10px 14px 12px' : 12, borderRadius: 12, background: p.bg, color: p.text, border: `1px solid ${p.border}`,
      fontFamily: SANS, fontSize: 13, lineHeight: 1.4, overflow: 'hidden', boxSizing: 'border-box' }}>
      {view === 0
        ? <Activity p={p} t={t} wide={wide} switcher={switcher} />
        : <Heatmap p={p} t={t} wide={wide} switcher={switcher} />}
    </div>
  );
}

const Chip = ({ p, wide, on, onClick, children }) => (
  <button type="button" aria-pressed={on} onClick={onClick}
    style={{ flex: '1 1 auto', minHeight: wide ? 26 : 44, padding: wide ? '0 10px' : '0 6px', border: 0, borderRadius: 6, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12,
      fontWeight: on ? 600 : 400, background: on ? (p.dark ? p.border : p.panel) : 'transparent', color: on ? p.text : p.soft }}>
    {children}
  </button>
);

const Made = ({ p, t }) => <span style={{ fontSize: 11, color: p.dim, whiteSpace: 'nowrap' }}>{t.made}</span>;
const Heading = ({ children }) => <span style={{ fontWeight: 600, fontSize: 13 }}>{children}</span>;

// ---------------------------------------------------------------- Activity
const N = A.samples.length;
const SUMMIT = A.samples.reduce((best, s, i) => (s.alt > A.samples[best].alt ? i : best), 0);
const TRACK = A.samples.map((s) => s.p);
const clamp = (i) => Math.max(0, Math.min(N - 1, i));

function Activity({ p, t, wide, switcher }) {
  const [cur, setCur] = useState(SUMMIT);
  const s = A.samples[cur];

  const figure = (label, value, unit) => (
    <div key={label} style={{ minWidth: 0 }}>
      <div style={{ fontSize: 11, color: p.soft }}>{label}</div>
      <div style={{ fontFamily: MONO, fontWeight: 600, fontSize: wide ? 18 : 17, lineHeight: 1.25, whiteSpace: 'nowrap' }}>
        {value}{unit ? <span style={{ fontFamily: SANS, fontWeight: 400, fontSize: 11, color: p.soft, marginLeft: 4 }}>{unit}</span> : null}
      </div>
    </div>
  );

  const head = (
    <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', gap: wide ? 6 : 10 }}>
      {!wide ? switcher : null}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}>
            <span style={{ fontSize: wide ? 19 : 20, fontWeight: 600, lineHeight: 1.25 }}>{t.name}</span>
            {wide ? <Made p={p} t={t} /> : null}
          </div>
          <div style={{ fontSize: 12, color: p.soft }}>{t.sport} <span style={{ color: p.dim }}>·</span> {t.date}</div>
        </div>
        {wide ? switcher : null}
      </div>
      <div style={wide ? { display: 'flex', flexWrap: 'wrap', gap: '4px 30px' } : { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px 10px' }}>
        {figure(t.distance, num(t, A.dist, 1), 'km')}
        {figure(t.time, clock(A.time))}
        {figure(t.pace, clock(A.time / A.dist), '/km')}
        {figure(t.gain, num(t, A.gain), 'm')}
        {figure(t.ahr, num(t, A.hr), 'bpm')}
        {figure(t.cal, num(t, A.calories), 'kcal')}
      </div>
    </div>
  );

  const map = <ActivityMap p={p} t={t} wide={wide} cur={cur} setCur={setCur} />;
  const curves = <Curves p={p} t={t} wide={wide} cur={cur} setCur={setCur} s={s} />;
  const splits = <Splits p={p} t={t} wide={wide} cur={cur} />;
  const zones = <Zones p={p} t={t} />;

  return (
    <>
      {head}
      {wide ? (
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', gap: 18 }}>
          <div style={{ flex: '1 1 0', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{map}{curves}</div>
          <div style={{ flex: '0 0 216px', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>{splits}{zones}</div>
        </div>
      ) : (
        <>{map}{curves}{splits}{zones}<Made p={p} t={t} /></>
      )}
    </>
  );
}

function ActivityMap({ p, t, wide, cur, setCur }) {
  const [ref, { w, h }] = useSize(wide ? 500 : 320, wide ? 220 : 260);
  const P = useMemo(() => projector(TRACK, w, h, [14, 14, 14, 14]), [w, h]);
  const pts = useMemo(() => TRACK.map(P), [P]);
  const d = useMemo(() => path(TRACK, P), [P]);
  // Only a pointer near the track moves the cursor.
  const point = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * w, y = ((e.clientY - b.top) / b.height) * h;
    let best = -1, near = 32 * 32;
    pts.forEach((q, i) => {
      const dd = (q[0] - x) ** 2 + (q[1] - y) ** 2;
      // The start and the finish overlap: between equals, stay close to where the cursor is.
      if (dd < near - 4 || (best >= 0 && dd < near + 4 && Math.abs(i - cur) < Math.abs(best - cur))) { best = i; near = Math.min(near, dd); }
    });
    if (best >= 0) setCur(best);
  };
  return (
    <div ref={ref} style={mapBox(p, wide ? { flex: '1.1 1 0', minHeight: 0 } : { aspectRatio: '5 / 4', width: '100%' })}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${t.map}: ${t.name}`} onPointerMove={point} onPointerDown={point} style={{ ...fillSvg, touchAction: 'pan-y', cursor: 'crosshair' }}>
        <Terrain p={p} P={P} />
        <path d={d} fill="none" stroke={p.accent} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        <Dot at={pts[0]} r="5" fill={p.text} ring={p.bg} />
        <Dot at={pts[N - 1]} r="4" fill={p.accent} ring={p.bg} />
        <Dot at={pts[cur]} r="7" fill={p.text} ring={p.bg} />
      </svg>
    </div>
  );
}

// Scale from the 2nd to the 98th percentile, with a little air, as in the app (src/ui/chart.rs).
const range = (ys) => {
  const v = [...ys].sort((a, b) => a - b);
  const lo = v[Math.round((v.length - 1) * 0.02)], hi = v[Math.round((v.length - 1) * 0.98)];
  const air = (hi - lo || 1) * 0.08;
  return [lo - air, hi + air];
};
const SERIES = ['pace', 'hr', 'alt'].map((key) => {
  const ys = A.samples.map((s) => s[key]);
  return { key, ys, scale: range(ys) };
});

function Chart({ p, label, color, series, invert, wide, cur }) {
  const [ref, { w, h }] = useSize(wide ? 500 : 320, wide ? 40 : 64);
  const { ys, scale: [lo, hi] } = series;
  const px = (i) => (A.samples[i].x / A.dist) * w;
  const py = (v) => {
    const f = Math.max(-0.02, Math.min(1.02, (v - lo) / (hi - lo)));
    return h * (invert ? f : 1 - f);
  };
  const line = useMemo(() => ys.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join('L'), [ys, w, h]);
  return (
    <div style={{ flex: wide ? '1 1 0' : 'none', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <span style={{ fontSize: 11, color: p.soft, lineHeight: 1.3 }}>{label}</span>
      <div ref={ref} style={wide ? { position: 'relative', flex: '1 1 0', minHeight: 0 } : { position: 'relative', height: 64 }}>
        <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={fillSvg}>
          <path d={`M0,${h}L${line}L${w},${h}Z`} fill={color} fillOpacity="0.13" />
          <path d={`M${line}`} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
          <line x1={px(cur)} x2={px(cur)} y1="0" y2={h} stroke={p.soft} strokeWidth="1" />
          <circle cx={px(cur)} cy={py(ys[cur])} r="3.5" fill={color} />
        </svg>
      </div>
    </div>
  );
}

function Curves({ p, t, wide, cur, setCur, s }) {
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * A.dist;
    let i = A.samples.findIndex((q) => q.x >= x);
    if (i < 0) i = N - 1;
    else if (i > 0 && x - A.samples[i - 1].x < A.samples[i].x - x) i -= 1;
    setCur(clamp(i));
  };
  const key = (e) => {
    const step = e.shiftKey ? 20 : 2;
    const to = { ArrowLeft: cur - step, ArrowRight: cur + step, Home: 0, End: N - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setCur(clamp(to));
  };
  const read = [
    ['km', num(t, s.x, 2), '', p.text], [t.pace, clock(s.pace), '/km', p.accent], [t.hrS, num(t, s.hr), 'bpm', p.red], [t.alt, num(t, s.alt), 'm', p.text],
  ];
  const text = read.map(([l, v, u]) => `${l} ${v} ${u}`.trim()).join(', ');
  return (
    <div style={{ flex: wide ? '1 1 0' : 'none', minHeight: wide ? 0 : undefined, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={wide ? { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 14px' } : { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 4 }}>
        {wide ? <span style={{ marginRight: 'auto' }}><Heading>{t.profile}</Heading></span> : null}
        {read.map(([l, v, u, c]) => (
          <span key={l} style={{ display: 'flex', flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'baseline' : 'flex-start', columnGap: 5, whiteSpace: 'nowrap', minWidth: 0 }}>
            <span style={{ fontSize: 11, color: p.dim }}>{l}</span>
            <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 600, color: c }}>{v}{u ? <span style={{ fontFamily: SANS, fontWeight: 400, fontSize: 10, color: p.soft, marginLeft: 2 }}>{u}</span> : null}</span>
          </span>
        ))}
      </div>
      <div role="slider" tabIndex={0} title={t.hint} aria-label={`${t.cursor}. ${t.hint}`} aria-valuemin={0} aria-valuemax={+A.dist.toFixed(2)} aria-valuenow={+s.x.toFixed(2)} aria-valuetext={text}
        onPointerMove={move} onPointerDown={move} onKeyDown={key}
        style={{ flex: wide ? '1 1 0' : 'none', minHeight: wide ? 0 : undefined, display: 'flex', flexDirection: 'column', gap: wide ? 2 : 8, touchAction: 'pan-y', cursor: 'crosshair', borderRadius: 4, userSelect: 'none' }}>
        <Chart p={p} wide={wide} cur={cur} label={t.pace} color={p.accent} series={SERIES[0]} invert />
        <Chart p={p} wide={wide} cur={cur} label={t.hr} color={p.red} series={SERIES[1]} />
        <Chart p={p} wide={wide} cur={cur} label={t.alt} color={p.soft} series={SERIES[2]} />
      </div>
    </div>
  );
}

const FULL = A.splits.filter((q) => q.km >= 0.5).map((q) => q.pace);
const FASTEST = Math.min(...FULL), SLOWEST = Math.max(...FULL);

function Splits({ p, t, wide, cur }) {
  const here = Math.max(0, Math.ceil(A.samples[cur].x - 1e-9) - 1);
  const row = { display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) 30px 34px', alignItems: 'center', gap: 8, fontSize: 11 };
  const right = { textAlign: 'right' };
  return (
    <div style={{ flex: wide ? '1 1 0' : 'none', minHeight: wide ? 0 : undefined, display: 'flex', flexDirection: 'column' }}>
      <Heading>{t.perKm}</Heading>
      <div style={{ ...row, color: p.dim, margin: '4px 0 2px' }}><span>Km</span><span>{t.pace}</span><span style={right}>{t.hrS}</span><span style={right}>{t.dplus}</span></div>
      <div style={wide ? { flex: '1 1 0', minHeight: 0, overflowY: 'auto' } : undefined}>
        {A.splits.map((q, i) => {
          // The faster, the longer; the fastest kilometre in the accent.
          const share = Math.max(0.05, Math.min(1, 0.35 + (0.65 * (SLOWEST - q.pace)) / (SLOWEST - FASTEST || 1)));
          const best = q.km >= 0.5 && q.pace === FASTEST;
          return (
            <div key={q.n} style={{ ...row, height: 21, fontFamily: MONO, color: p.soft }}>
              <span style={{ color: i === here ? p.accent : p.soft, fontWeight: i === here ? 600 : 400 }}>{q.km < 0.95 ? num(t, q.km, 2) : q.n}</span>
              <span style={{ position: 'relative', height: 17, display: 'flex', alignItems: 'center' }}>
                <i style={{ position: 'absolute', left: 0, top: 1, bottom: 1, width: `${share * 100}%`, borderRadius: 3, background: best ? mix(p.accent, p.bg, 0.35) : (p.dark ? p.border : p.panel) }} />
                <span style={{ position: 'relative', paddingLeft: 5, color: p.text, whiteSpace: 'nowrap' }}>{clock(q.pace)} <span style={{ color: p.soft, fontFamily: SANS, fontSize: 10 }}>/km</span></span>
              </span>
              <span style={right}>{num(t, q.hr)}</span>
              <span style={right}>{num(t, q.gain)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Zones({ p, t }) {
  const shades = [0.16, 0.32, 0.52, 0.74, 1].map((k) => mix(p.accent, p.bg, k));
  const label = (v, i) => `Z${i + 1} ${Math.round(v / 60)} min`;
  return (
    <div style={{ flex: '0 0 auto' }}>
      <Heading>{t.zones}</Heading>
      <div role="img" aria-label={`${t.zones}: ${A.zones.map(label).join(', ')}`} style={{ display: 'flex', gap: 1, height: 10, borderRadius: 3, overflow: 'hidden', marginTop: 6 }}>
        {A.zones.map((v, i) => (v > 0 ? <i key={i} style={{ flex: `${v} 1 0`, background: shades[i] }} /> : null))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '2px 6px', marginTop: 6, fontFamily: MONO, fontSize: 10, color: p.soft }}>
        {A.zones.map((v, i) => (
          <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}><i style={{ flex: 'none', width: 7, height: 7, borderRadius: 2, background: shades[i] }} />{label(v, i)}</span>
        ))}
      </div>
      <div style={{ fontSize: 10, color: p.dim, marginTop: 3 }}>{t.zonesNote}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Heatmap
const SPORT_KEYS = [null, 'run', 'trail', 'bike'];
const ALL_POINTS = TRACKS.flatMap((x) => x.pts);

function Heatmap({ p, t, wide, switcher }) {
  const [sport, setSport] = useState(0);
  const [ref, { w, h }] = useSize(wide ? 800 : 320, wide ? 520 : 400);
  // On desktop the panel floats over the left of the map, as in the app.
  const P = useMemo(() => projector(ALL_POINTS, w, h, wide ? [16, 24, 16, 252] : [12, 12, 12, 12]), [w, h, wide]);
  const lines = useMemo(() => TRACKS.map((x) => ({ sport: x.sport, d: path(x.pts, P) })), [P]);
  const shown = TRACKS.filter((x) => !sport || x.sport === SPORT_KEYS[sport]);
  const total = shown.reduce((a, x) => a + x.km, 0);
  // Translucent passes pile up: pale where one went, deep where many did (reversed on dark).
  const ink = p.dark ? '#f0a478' : '#9a4018';
  const ramp = p.dark ? ['#6e4a38', '#ffd0b0'] : ['#e0b39c', '#6e3418'];

  const panel = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, boxSizing: 'border-box', background: p.bg, borderRadius: 8,
      ...(wide ? { position: 'absolute', top: 10, left: 10, width: 228, padding: 12, boxShadow: '0 2px 12px rgba(0,0,0,.14)' } : {}) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}><Heading>{t.heat}</Heading><Made p={p} t={t} /></div>
      <div aria-live="polite" style={{ fontSize: 12, color: p.soft }}>{shown.length} {t.outings} · {num(t, total)} km</div>
      <div role="group" aria-label={t.sports} style={{ display: 'flex', gap: 2, padding: 2, border: `1px solid ${p.border}`, borderRadius: 8 }}>
        {t.filter.map((l, i) => <Chip key={l} p={p} wide={wide} on={sport === i} onClick={() => setSport(i)}>{l}</Chip>)}
      </div>
      <div>
        <div style={{ height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${ramp[0]}, ${ramp[1]})` }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: p.soft, marginTop: 3 }}><span>{t.one}</span><span>{t.most}</span></div>
      </div>
    </div>
  );

  return (
    <>
      {wide ? <div style={{ flex: '0 0 auto', display: 'flex', justifyContent: 'flex-end' }}>{switcher}</div> : <>{switcher}{panel}</>}
      <div ref={ref} style={mapBox(p, wide ? { flex: '1 1 0', minHeight: 0 } : { aspectRatio: '4 / 5', width: '100%' })}>
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${t.heat}: ${shown.length} ${t.outings}`} style={fillSvg}>
          <Terrain p={p} P={P} />
          <g fill="none" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
            {lines.map((l, i) => (!sport || l.sport === SPORT_KEYS[sport] ? <path key={i} d={l.d} strokeOpacity="0.34" /> : null))}
          </g>
        </svg>
        {wide ? panel : null}
      </div>
    </>
  );
}
