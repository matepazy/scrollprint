import type { Details } from './details';
import { clip, duration, esc, num, plural, SHARE_WAYS, typed } from './scenes';
import type { Count, Stats } from './stats';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const date = (t: number) => new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const hour = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
/** Rows shown before "Show all". */
const FIRST = 7;

interface Row { label: string; value: string; size: number }

/** A ranked list with a bar behind each row's share of the largest. */
function list(title: string, rows: Row[], hint = ''): string {
  if (!rows.length) return '';
  const max = Math.max(...rows.map((r) => r.size));
  const li = (r: Row) => `<li style="--w:${((r.size / max) * 100).toFixed(1)}%"><span>${r.label}</span><b>${r.value}</b></li>`;
  const rest = rows.slice(FIRST);
  return `<section class="block"><h2>${title}</h2>${hint ? `<p class="note">${hint}</p>` : ''}<ol>${rows.slice(0, FIRST).map(li).join('')}</ol>${
    rest.length ? `<details><summary>Show all ${rows.length}</summary><ol start="${FIRST + 1}">${rest.map(li).join('')}</ol></details>` : ''
  }</section>`;
}
const counts = (items: Count[], label: (t: string) => string): Row[] => items.map((c) => ({ label: label(c.text), value: num(c.n), size: c.n }));

function monthBars(d: Details, index: number): string {
  const { name, values } = d.months[index];
  const max = Math.max(...values);
  return values
    .map((n, i) => {
      const known = i >= d.covered[0] && i <= d.covered[1];
      const text = known || n ? num(n) : 'not in your file';
      return `<li class="${n === max ? 'peak' : ''}" title="${MONTHS[i]}: ${text}"><span class="sr">${MONTHS[i]}, ${name.toLowerCase()}: ${text}</span><b aria-hidden="true">${known || n ? compact.format(n) : '–'}</b><i style="--h:${(n / max).toFixed(3)}"></i><em aria-hidden="true">${MONTHS[i][0]}</em></li>`;
    })
    .join('');
}

export function renderStats(root: HTMLElement, s: Stats, d: Details) {
  const hours = s.watchMs / 3_600_000;
  const facts: [string, string, boolean?][] = [
    ['Videos', num(s.videos)],
    ['Watch time', hours >= 1 ? plural(hours, 'hour') : duration(s.watchMs), true],
    ['Videos a day', num(s.perDay)],
    ['Days you watched', `${num(d.activeDays)} of ${num(s.span)}`],
    ['Visits a day', (d.visits / s.span).toLocaleString('en-US', { maximumFractionDigits: 1 }), true],
    ['Average visit', duration(s.watchMs / d.visits), true],
    ['Skipped within 3 seconds', num(d.skips), true],
  ];
  if (d.longestBreak) facts.push(['Longest break', duration(d.longestBreak.end - d.longestBreak.start), true]);
  const more: [string, number][] = [
    ['Likes', s.likes], ['Comments', s.comments], ['Searches', s.searches], ['Shares', s.shares], ['Saves', s.savedTotal],
    ['Follows', s.follows], ['New followers', d.followers], ['LIVEs watched', s.lives], ['Your posts', s.posts.length],
  ];
  facts.push(...more.filter(([, n]) => n > 0).map(([k, n]): [string, string] => [k, num(n)]));

  const maxHeat = Math.max(...d.heat.flat());
  let top = [0, 0];
  d.heat.forEach((row, w) => row.forEach((n, h) => n > d.heat[top[0]][top[1]] && (top = [w, h])));
  const cellText = (w: number, h: number) => `${DAYS[w]}s at ${hour(h)}: ${plural(d.heat[w][h], 'video')}`;

  root.innerHTML = `
    <header><p>${s.user ? `@${esc(s.user)}` : 'Your year'}, ${s.year}</p><h1 tabindex="-1">All your stats</h1></header>
    <section class="block wide"><h2 class="sr">Totals</h2><dl>${facts
      .map(([k, v, guess]) => `<div><dt>${k}${guess ? '<sup aria-hidden="true">*</sup><span class="sr"> (estimate)</span>' : ''}</dt><dd>${v}</dd></div>`)
      .join('')}</dl><p class="note">* Estimated from the gaps between videos. The file has no exact watch times.</p></section>
    <section class="block wide"><h2>Month by month</h2>
      <div class="tabs" role="group" aria-label="What to show">${d.months.map((m, i) => `<button data-month="${i}" aria-pressed="${i === 0}">${m.name}</button>`).join('')}</div>
      <ol class="months">${monthBars(d, 0)}</ol></section>
    <section class="block wide"><h2>Your week, hour by hour</h2>
      <p class="readout" aria-live="polite">Busiest: ${cellText(top[0], top[1])}</p>
      <table class="heat"><caption class="sr">Videos by weekday and hour</caption>
        <thead><tr><td></td>${d.heat[0].map((_, h) => `<th scope="col"><span class="sr">${hour(h)}</span>${h % 6 ? '' : `<span aria-hidden="true">${hour(h).replace(' ', '')}</span>`}</th>`).join('')}</tr></thead>
        <tbody>${d.heat
          .map((row, w) => `<tr><th scope="row"><span class="sr">${DAYS[w]}</span><span aria-hidden="true">${DAYS[w][0]}</span></th>${row
            .map((n, h) => `<td data-tip="${cellText(w, h)}" style="--v:${Math.round(Math.sqrt(n / maxHeat) * 100)}%"><span class="sr">${n}</span></td>`)
            .join('')}</tr>`)
          .join('')}</tbody></table>
      <p class="scale" aria-hidden="true">Fewer <i></i> More</p></section>
    ${list('Top searches', counts(d.searches, (t) => typed(clip(t, 60))))}
    ${list('Top hashtags', counts(d.hashtags, (t) => esc(clip(t, 40))), 'From the captions of videos you watched.')}
    ${list('Top emoji', counts(d.emoji, (t) => `<span class="em">${typed(t)}</span>`), 'From your comments.')}
    ${list('How you share', counts(d.shareMethods, (t) => esc(SHARE_WAYS[t]?.name ?? clip(t, 30))))}
    ${list('Biggest days', d.bigDays.map((x) => ({ label: date(x.t), value: plural(x.n, 'video'), size: x.n })))}
    ${list('Longest visits', d.longVisits.map((v) => ({ label: `${date(v.start)}, ${clock(v.start)}`, value: duration(v.end - v.start), size: v.end - v.start })), 'Without a break of five minutes or more.')}`;

  root.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-month]');
    if (!b) return;
    root.querySelectorAll('[data-month]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelector('.months')!.innerHTML = monthBars(d, +b.dataset.month!);
  };
  const readout = root.querySelector('.readout')!;
  root.onpointerover = root.onpointerdown = (e) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (!cell) return;
    root.querySelector('.picked')?.classList.remove('picked');
    cell.classList.add('picked');
    readout.textContent = cell.dataset.tip!;
  };
}
