// Time-zone helpers with no dependencies (Intl only). All times are epoch ms.
const FMT = new Map();
function fmt(tz) {
  let f = FMT.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    FMT.set(tz, f);
  }
  return f;
}

export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !/^[A-Za-z0-9_+\-/]{1,64}$/.test(tz)) return false;
  try { fmt(tz); return true; } catch { return false; }
}

/** Wall-clock parts of an instant in a zone. */
export function zonedParts(ms, tz) {
  const o = {};
  for (const p of fmt(tz).formatToParts(new Date(ms))) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return { y: o.year, m: o.month, d: o.day, h: o.hour, mi: o.minute, s: o.second };
}

function offsetMs(ms, tz) {
  const p = zonedParts(ms, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

/** The instant at which the wall clock in `tz` reads y-m-d h:mi. A time skipped by a DST jump lands just after the jump. */
export function zonedToUtc({ y, m, d, h, mi }, tz) {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const off1 = offsetMs(guess, tz);
  let t = guess - off1;
  const off2 = offsetMs(t, tz);
  if (off2 !== off1) t = guess - off2;
  return t;
}

export function parseHHMM(text) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(text || '').trim());
  if (!m) return null;
  return { h: Number(m[1]), mi: Number(m[2]), text: `${m[1].padStart(2, '0')}:${m[2]}` };
}

/** The next instant strictly after `now` when the wall clock in `tz` reads HH:MM. */
export function nextOccurrence(now, tz, hhmm) {
  const t = parseHHMM(hhmm);
  if (!t) throw new Error(`bad time "${hhmm}" (use HH:MM, 24-hour)`);
  const p = zonedParts(now, tz);
  for (let add = 0; add < 3; add++) {
    const day = new Date(Date.UTC(p.y, p.m - 1, p.d + add));
    const cand = zonedToUtc({ y: day.getUTCFullYear(), m: day.getUTCMonth() + 1, d: day.getUTCDate(), h: t.h, mi: t.mi }, tz);
    if (cand > now) return cand;
  }
  throw new Error('could not compute the next send time');
}

export function dayKey(ms, tz) {
  const p = zonedParts(ms, tz);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}
