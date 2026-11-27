import { useEffect, useRef, useState } from 'react';
import { ZONE_FIGURES } from './zoned/figures.js';
import { VMA_PCT, zoneRows } from './zoned/zones.js';

const MONO = "'JetBrains Mono', monospace";
const TEXT = "'Space Grotesk', sans-serif";
const DISPLAY = "'Bricolage Grotesque', 'Space Grotesk', sans-serif";
const ZONES = [0, 1, 2, 3, 4, 5];
// Strings from Zoned: locales/*/calculators.json and ZONE_META (label, benefit).
const COPY = {
  fr: {
    kicker: 'VMA · FC max → 6 zones', title: 'Calculateur de zones', vma: 'VMA', hrMax: 'FC max', zone: 'Zone',
    pace: 'Allure /km', hr: 'FC', unset: 'à poser', notSet: 'non posée', less: 'Moins', more: 'Plus', open: 'ouverte :',
    made: 'Exemple inventé', link: 'Ouvrir sur zoned.run', figures: 'Les six zones dessinées : le même coureur du pas de marche au sprint.',
    names: ['Récupération', 'Endurance', 'Tempo', 'Seuil', 'VO2max', 'Sprint'],
    say: ['Accélère la récupération entre les séances intenses', 'Construit la base aérobie, améliore l’économie de course',
      'Augmente l’endurance à allure marathon', 'Améliore la vitesse de croisière sur semi-marathon et plus',
      'Augmente la VMA et la capacité à maintenir des allures rapides', 'Améliore la vitesse pure et le kick final'],
  },
  en: {
    kicker: 'VMA · max HR → 6 zones', title: 'Zones calculator', vma: 'VMA', hrMax: 'Max HR', zone: 'Zone',
    pace: 'Pace /km', hr: 'HR', unset: 'to set', notSet: 'not set', less: 'Less', more: 'More', open: 'open:',
    made: 'Made-up example', link: 'Open on zoned.run', figures: 'The six zones drawn: the same runner from a walk to a sprint.',
    names: ['Recovery', 'Endurance', 'Tempo', 'Threshold', 'VO2max', 'Sprint'],
    say: ['Accelerates recovery between intense sessions', 'Builds aerobic base, improves running economy',
      'Increases endurance at marathon pace', 'Improves cruising speed for half-marathon and beyond',
      'Increases VO2max and ability to sustain fast paces', 'Improves pure speed and finishing kick'],
  },
};

// Zoned's tokens (styles/design/colors.css and zones.css).
const theme = (dark) => {
  const rgb = dark ? '237,235,231' : '23,22,20';
  const ink = dark ? '#EDEBE7' : '#171614';
  return {
    ink, muted: dark ? '#C2BFB9' : '#4A4845', faint: dark ? '#918E88' : '#6C6A65',
    page: dark ? '#171614' : '#F6F5F2', raised: dark ? '#211F1D' : '#FFFFFF', sunken: dark ? '#100F0E' : '#EFEEEA',
    inverse: dark ? '#171614' : '#F6F5F2', divider: `rgba(${rgb},.18)`, floor: dark ? '48%' : '18%',
    ramp: [...[.14, .30, .46, .62, .80].map((a) => `rgba(${rgb},${a})`), ink],
  };
};

const parse = (raw) => (raw.trim() === '' ? NaN : Number(raw.trim().replace(',', '.')));

// Zoned's StepField: the typed text stays a draft until it reads as a number in range.
function Stepper({ label, unit, value, onChange, step, min, max, decimals, fallback, lang, t, c }) {
  const show = (v) => (v === undefined ? '' : lang === 'fr' ? v.toFixed(decimals).replace('.', ',') : v.toFixed(decimals));
  const [draft, setDraft] = useState(null);
  const text = draft ?? show(value);
  const n = parse(text);
  const invalid = text.trim() !== '' && !(n >= min && n <= max);
  const move = (dir) => {
    const next = Math.min(max, Math.max(min, Math.round(((value ?? fallback) + dir * step) / step) * step));
    setDraft(null);
    onChange(Number(next.toFixed(decimals)));
  };
  const btn = { flex: 'none', width: 44, height: 44, padding: 0, border: `1.5px solid ${c.ink}`, borderRadius: 10,
    background: 'transparent', color: c.ink, font: `500 22px/1 ${TEXT}`, cursor: 'pointer', touchAction: 'manipulation', userSelect: 'none' };
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ marginBottom: 4, font: `400 10px/1.3 ${MONO}`, letterSpacing: '.16em', textTransform: 'uppercase', color: c.muted }}>{label} · {unit}</div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" style={btn} aria-label={`${t.less}, ${label}`} onClick={() => move(-1)}>−</button>
        <input type="text" inputMode={decimals ? 'decimal' : 'numeric'} aria-label={`${label} (${unit})`} aria-invalid={invalid || undefined}
          value={text} placeholder={t.unset} maxLength={6}
          onChange={(e) => {
            const raw = e.target.value;
            const v = parse(raw);
            setDraft(raw);
            if (raw.trim() === '') onChange(undefined);
            else if (v >= min && v <= max) onChange(v);
          }}
          onBlur={() => setDraft(null)}
          style={{ flex: '1 1 0', width: '100%', minWidth: 0, boxSizing: 'border-box', height: 44, padding: '0 4px', textAlign: 'center',
            border: `1.5px ${text === '' ? 'dashed' : 'solid'} ${invalid ? '#E8452A' : c.ink}`, borderRadius: 10,
            background: text === '' ? 'transparent' : c.raised, color: c.ink, font: `400 18px/1.2 ${MONO}` }} />
        <button type="button" style={btn} aria-label={`${t.more}, ${label}`} onClick={() => move(1)}>+</button>
      </div>
    </div>
  );
}

// Same scale for the six figures: the tallest (310.2) and widest (187.2) viewBoxes set it.
function Figures({ wide, t, c }) {
  return (
    <div role="img" aria-label={t.figures} style={{ display: 'grid', gridTemplateColumns: `repeat(${wide ? 6 : 3},minmax(0,1fr))`,
      gridTemplateRows: wide ? 'minmax(0,1fr)' : undefined, rowGap: 16,
      ...(wide ? { flex: '100 1 0', minHeight: 130, maxHeight: 290 } : { flex: 'none' }) }}>
      {ZONE_FIGURES.map(([viewBox, body, foot], i) => {
        const [, , w] = viewBox.split(' ').map(Number);
        return (
          <div key={viewBox} style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
            <div style={{ ...(wide ? { flex: '1 1 0', minHeight: 0 } : { height: 150 }), containerType: 'size', display: 'flex',
              alignItems: 'flex-end', justifyContent: 'center', borderBottom: `1.5px solid ${!wide && i < 3 ? c.divider : c.ink}`,
              color: `color-mix(in srgb, ${c.ink} ${c.floor}, ${c.ramp[i]})` }}>
              <svg viewBox={viewBox} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round"
                style={{ flex: 'none', width: `min(${(w / 310.2) * 100}cqh, ${(w / 187.2) * 100}cqw)`, height: 'auto', marginBottom: -1 }}>
                <path d={body} />
                <path d={foot} stroke="#E8452A" />
              </svg>
            </div>
            <div aria-hidden="true" style={{ paddingTop: 3, textAlign: 'center', lineHeight: 1.3 }}>
              <div style={{ font: `700 12px/1.3 ${MONO}`, letterSpacing: '.04em' }}>Z{i + 1}</div>
              <div style={{ fontSize: wide ? 12 : 11, color: c.muted }}>{t.names[i]}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ZonedCalc({ dark, wide, lang }) {
  // a narrow desktop column: the fields go above the table rather than beside it
  const box = useRef(null);
  const [tight, setTight] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || !window.ResizeObserver) return undefined;
    const ro = new ResizeObserver(() => setTight(el.clientWidth < 560));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const t = COPY[lang] || COPY.en;
  const c = theme(dark);
  const [vma, setVma] = useState(15);
  const [hrMax, setHrMax] = useState(188);
  const [zone, setZone] = useState(1);
  const rows = zoneRows(vma, hrMax);
  const head = { padding: '0 0 4px', borderBottom: `1.5px solid ${c.ink}`, font: `400 10px/1.3 ${MONO}`, letterSpacing: '.12em',
    textTransform: 'uppercase', color: c.muted, textAlign: 'right', whiteSpace: 'nowrap' };
  const cell = { padding: '0 0 0 6px', textAlign: 'right', fontFamily: MONO, fontSize: wide ? 13 : 11, whiteSpace: 'nowrap' };
  const dash = <span aria-label={t.notSet} style={{ color: c.muted }}>-</span>;

  const fields = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <Stepper label={t.vma} unit="km/h" value={vma} onChange={setVma} step={0.1} min={8} max={30} decimals={1} fallback={15} lang={lang} t={t} c={c} />
      <Stepper label={t.hrMax} unit="bpm" value={hrMax} onChange={setHrMax} step={1} min={100} max={250} decimals={0} fallback={180} lang={lang} t={t} c={c} />
    </div>
  );
  // Each axis label sits at its real share of the band (50 → 120 % VMA).
  const band = (
    <div style={{ flex: 'none' }}>
      <div role="group" aria-label={t.zone} style={{ display: 'flex', gap: 2, padding: '0 3px' }}>
        {VMA_PCT.map(([a, b], i) => (
          <button type="button" key={a} aria-pressed={zone === i} aria-label={`Z${i + 1} ${t.names[i]}`} onClick={() => setZone(i)}
            style={{ flex: `${b - a} 1 0`, minWidth: 0, height: wide ? 28 : 44, padding: 0, border: 0, borderRadius: 4, cursor: 'pointer',
              background: c.ramp[i], color: i >= 3 ? c.inverse : c.ink, font: `400 10px/1 ${MONO}`,
              outline: zone === i ? `2px solid ${c.ink}` : undefined, outlineOffset: 1 }}>Z{i + 1}</button>
        ))}
      </div>
      <div aria-hidden="true" style={{ position: 'relative', height: 14, margin: '5px 3px 0', font: `400 10px/1.3 ${MONO}`, color: c.faint, whiteSpace: 'nowrap' }}>
        <span style={{ position: 'absolute', left: 0 }}>50 %</span>
        <span style={{ position: 'absolute', left: `${(50 / 70) * 100}%`, transform: 'translateX(-50%)' }}>100 % VMA</span>
        <span style={{ position: 'absolute', right: 0 }}>120 %</span>
      </div>
    </div>
  );
  const table = (
    <table style={{ width: '100%', height: wide ? '100%' : undefined, borderCollapse: 'collapse', fontSize: wide ? 14 : 13 }}>
      <thead><tr style={{ height: 18 }}>
        <th scope="col" style={{ ...head, textAlign: 'left' }}>{t.zone}</th>
        <th scope="col" style={head}>{t.pace}</th>
        <th scope="col" style={{ ...head, paddingRight: 4 }}>{t.hr}</th>
      </tr></thead>
      <tbody>{ZONES.map((i) => (
        <tr key={i} onClick={() => setZone(i)} style={{ cursor: 'pointer', borderBottom: `1px solid ${c.divider}`,
          background: zone === i ? c.sunken : undefined, fontWeight: zone === i ? 500 : 400 }}>
          <th scope="row" style={{ padding: 0, textAlign: 'left', fontWeight: 'inherit' }}>
            <button type="button" aria-pressed={zone === i} style={{ display: 'flex', alignItems: 'center', gap: wide ? 10 : 6, width: '100%',
              minHeight: wide ? 26 : 44, padding: '0 0 0 4px', border: 0, background: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
              <span style={{ fontFamily: MONO, fontWeight: 700 }}>Z{i + 1}</span>{t.names[i]}
            </button>
          </th>
          <td style={cell}>{rows[i].pace ?? dash}</td>
          <td style={{ ...cell, paddingRight: 4 }}>{rows[i].hr ?? dash}</td>
        </tr>
      ))}</tbody>
    </table>
  );
  const say = <p aria-live="polite" style={{ margin: 0, fontSize: 13, lineHeight: 1.4, color: c.muted }}>Z{zone + 1} {t.open} {t.say[zone]}</p>;
  const foot = (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}>
      <span style={{ font: `400 10px/1.3 ${MONO}`, letterSpacing: '.12em', textTransform: 'uppercase', color: c.faint }}>{t.made}</span>
      <a href="https://zoned.run/calculators/zones" target="_blank" rel="noreferrer"
        style={{ display: 'inline-flex', alignItems: 'center', minHeight: wide ? 24 : 44, fontSize: 13 }}>{t.link} ↗</a>
    </div>
  );

  return (
    <div ref={box} className="zoned-calc" style={{ display: 'flex', flexDirection: 'column', gap: wide ? 10 : 16, minWidth: 0, boxSizing: 'border-box',
      ...(wide ? { flex: '1 1 auto', minHeight: 0, maxHeight: 720, padding: '14px 20px', overflow: 'hidden' } : { flex: 'none', padding: 14 }),
      border: `1px solid ${c.ink}`, borderRadius: 26, background: c.page, color: c.ink, fontFamily: TEXT, lineHeight: 1.4 }}>
      <div style={{ flex: 'none' }}>
        <div style={{ font: `400 11px/1.3 ${MONO}`, letterSpacing: '.16em', textTransform: 'uppercase', color: c.faint }}>{t.kicker}</div>
        <h3 style={{ margin: '2px 0 0', fontFamily: DISPLAY, fontWeight: 700, fontSize: 26, lineHeight: 1.05, letterSpacing: '-.025em' }}>{t.title}</h3>
      </div>
      <Figures wide={wide} t={t} c={c} />
      {wide ? <>
        {band}
        <div style={{ flex: '1 0 auto', display: 'grid', gridTemplateColumns: tight ? 'minmax(0,1fr)' : 'minmax(0,220px) minmax(0,1fr)', gap: tight ? 12 : 24 }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>{fields}{foot}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{table}{say}</div>
        </div>
      </> : <>{fields}{band}{table}{say}{foot}</>}
    </div>
  );
}
