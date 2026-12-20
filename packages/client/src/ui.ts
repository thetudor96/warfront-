// The HTML side of the interface: top bar, side panel, event log, nation picker.

import {
  BUILDING_TYPES, MAP, NATIONS, PROVINCES, REGIONS, recruitableNow, RESOURCE_KEYS, UNIT_TYPES, edgeDays,
  formatDate, regionDailyProduction, scaleResources, toDate, type ArmyState, type MatchSnapshot, type Resources,
} from '@warfront/shared';
import { store } from './state.ts';

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number) => Math.floor(n).toLocaleString('en-US');
const ICON: Record<string, string> = { food: '🌾', materials: '🪵', iron: '⛏️', gold: '🪙' };
const TERRAIN: Record<string, string> = {
  farmland: 'Farmland', pasture: 'Pasture', forest: 'Forest', mountain: 'Mountains', rocky_river: 'Rocky river',
};
const nationName = (id: string) => NATIONS.get(id)?.name ?? id;
const chip = (id: string) =>
  `<span class="chip" style="background:${esc(NATIONS.get(id)?.color ?? '#999')}"></span>${esc(nationName(id))}`;
const costText = (r: Resources, empty = 'free') =>
  RESOURCE_KEYS.filter((k) => r[k] >= 1).map((k) => `${ICON[k]} ${fmt(r[k])}`).join('  ') || empty;

export function toast(msg: string) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout((t as unknown as { _h: number })._h);
  (t as unknown as { _h: number })._h = window.setTimeout(() => (t.hidden = true), 3500);
}
window.addEventListener('toast', (e) => toast((e as CustomEvent).detail));

async function act(p: Promise<{ ok: boolean; error?: string }>, success?: string) {
  const r = await p;
  if (!r.ok) toast(r.error ?? 'Something went wrong.');
  else if (success) toast(success);
}

/* ---------------- top bar ---------------- */

function renderTopbar(s: MatchSnapshot | null) {
  const bar = $('topbar');
  if (!s) {
    bar.innerHTML = `<b class="brand">Warfront</b><span>${store.socket.connected ? 'Loading…' : 'Connecting to the server…'}</span>`;
    return;
  }
  const me = store.nation;
  const stock = me ? s.nations.find((n) => n.id === me)?.stock : null;
  const dayFrac = Math.min(1, (Date.now() - s.lastTickAt) / s.msPerGameDay);
  bar.innerHTML = `
    <b class="brand">Warfront</b>
    ${me ? `<span class="who">${chip(me)} <small>${esc(s.you.playerName ?? '')}</small></span>` : '<span>Spectating</span>'}
    <span class="date" title="1 real day = 1 game year">📅 ${esc(formatDate(s.gameDay))}
      <span class="dayprog"><span style="width:${Math.round(Math.max(0, dayFrac) * 100)}%"></span></span></span>
    ${stock ? RESOURCE_KEYS.map((k) => `<span class="res" title="${k}">${ICON[k]} ${fmt(stock[k])}</span>`).join('') : ''}
    <span class="spacer"></span>
    ${me ? '<button id="leave" class="link">Leave</button>' : '<button id="pick">Pick a nation</button>'}
  `;
  $('pick')?.addEventListener('click', showNationPicker);
  $('leave')?.addEventListener('click', () => {
    if (confirm('Leave this nation on this browser? You will need to pick a free nation again.')) store.logout();
  });
}

/* ---------------- nation picker ---------------- */

export function showNationPicker() {
  const s = store.snap;
  if (!s) return;
  const m = $('modal');
  const count = (id: string) => MAP.provinces.filter((p) => p.nation === id).length;
  m.innerHTML = `
    <div class="dialog">
      <h2>Choose your nation</h2>
      <p>Europe, 1180. Pick a free nation to rule. The world keeps running while you are away.</p>
      <label>Your name <input id="pname" maxlength="32" placeholder="e.g. Philip" /></label>
      <div class="nations">
        ${s.nations.map((n) => `
          <button class="nation" data-id="${esc(n.id)}" ${n.player ? 'disabled' : ''}>
            ${chip(n.id)} <small>${count(n.id)} provinces${n.player ? ` · ruled by ${esc(n.player)}` : ''}</small>
          </button>`).join('')}
      </div>
      <button id="closepick" class="link">Just watch</button>
    </div>`;
  m.hidden = false;
  $('closepick').addEventListener('click', () => (m.hidden = true));
  m.querySelectorAll<HTMLButtonElement>('.nation').forEach((b) =>
    b.addEventListener('click', async () => {
      const name = ($('pname') as HTMLInputElement).value.trim();
      if (!name) return toast('Enter your name first.');
      const r = await store.join(name, b.dataset.id!);
      if (!r.ok) return toast(r.error);
      m.hidden = true;
    }),
  );
}

/* ---------------- side panel ---------------- */

function renderPanel(s: MatchSnapshot | null) {
  const panel = $('panel');
  const sel = store.selection;
  if (!s) return void (panel.innerHTML = '');
  if (!sel) {
    panel.innerHTML = helpHtml(s);
    panel.querySelector('#pick2')?.addEventListener('click', showNationPicker);
    return;
  }
  if (sel.kind === 'army') {
    const a = s.armies.find((x) => x.id === sel.id);
    panel.innerHTML = a ? armyHtml(s, a) : '';
    if (a) wireArmy(a);
    return;
  }
  panel.innerHTML = regionHtml(s, sel.id);
  wireRegion(s, sel.id);
}

function helpHtml(s: MatchSnapshot) {
  const me = store.nation;
  return `
    <h3>How to play</h3>
    <ul class="help">
      <li>Drag to move the map, scroll or pinch to zoom.</li>
      <li>Click a region to see it. Click one of your cities to build, recruit and form armies.</li>
      <li>Click an army, then <b>right-click</b> a region (or press <b>Move</b>) to march.</li>
      <li>Regions send their production to the province capital every week. Each capital sends everything to your national stock once a month, on a secret day.</li>
      <li>An army alone in an enemy region occupies it. Beat the garrison of a province capital and the whole province is yours.</li>
    </ul>
    ${me ? '' : '<button id="pick2">Pick a nation</button>'}
    <p class="muted">${s.nations.filter((n) => n.player).length} of ${s.nations.length} nations have a player.</p>`;
}

function regionHtml(s: MatchSnapshot, id: string) {
  const def = REGIONS.get(id)!;
  const r = s.regions.find((x) => x.id === id)!;
  const pdef = PROVINCES.get(def.province)!;
  const prov = s.provinces.find((p) => p.id === def.province)!;
  const me = store.nation;
  const mine = prov.owner === me;
  const isCity = pdef.capitalRegion === id;
  let html = `
    <h3>${esc(def.name)}</h3>
    <div class="sub">${esc(TERRAIN[def.terrain])} region of <b>${esc(pdef.name)}</b>${isCity ? ' · province capital' : ''}</div>`;
  if (isCity && mine && prov.buildings) {
    html += `<div class="tabs">
      <button class="tab ${store.cityTab === 'economy' ? 'on' : ''}" data-tab="economy">🏛️ Economy</button>
      <button class="tab ${store.cityTab === 'army' ? 'on' : ''}" data-tab="army">⚔️ Army</button>
    </div>`;
    if (store.cityTab === 'army') return html + cityArmyHtml(s, pdef.id);
  }
  html += `
    <table class="kv">
      <tr><td>Owner</td><td>${chip(r.owner)}</td></tr>
      ${r.occupier ? `<tr><td>Occupied by</td><td>${chip(r.occupier)}</td></tr>` : ''}
      <tr><td>Population</td><td>${fmt(r.population)}</td></tr>
      <tr><td>Public order</td><td>${r.publicOrder}</td></tr>
      <tr><td>Reserves</td><td>${[def.iron && 'iron', def.gold && 'gold'].filter(Boolean).join(', ') || 'none'}</td></tr>`;
  if (mine && prov.buildings) {
    const daily = regionDailyProduction(def, prov.buildings, r.population);
    html += `<tr><td>Production</td><td>${costText(scaleResources(daily, 7))} / week</td></tr>`;
  }
  html += '</table>';
  const enemies = s.armies.filter((a) => a.region === id && a.nation !== me);
  if (enemies.length) {
    html += `<h4>Forces seen here</h4><ul class="list">${enemies.map((a) =>
      `<li>${chip(a.nation)} · ${esc(a.status === 'garrison' ? 'garrison' : 'army')} of about ${fmt(a.size)}</li>`).join('')}</ul>`;
  }
  if (!isCity) {
    html += `<p class="muted">Province capital: <a href="#" data-goto="${esc(pdef.capitalRegion)}">${esc(pdef.city.name)}</a></p>`;
    return html;
  }
  if (!mine || !prov.buildings) return html;
  return html + cityEconomyHtml(s, pdef.id);
}

function cityEconomyHtml(s: MatchSnapshot, provinceId: string) {
  const pdef = PROVINCES.get(provinceId)!;
  const prov = s.provinces.find((p) => p.id === provinceId)!;
  const b = prov.buildings!;
  const building = s.buildOrders.filter((o) => o.province === provinceId);
  const month = toDate(s.gameDay);
  let total = scaleResources(regionDailyProduction(REGIONS.get(pdef.regions[0])!, b, 0), 0);
  const rows = pdef.regions.map((rid) => {
    const rs = s.regions.find((r) => r.id === rid)!;
    const week = rs.occupier ? null : scaleResources(regionDailyProduction(REGIONS.get(rid)!, b, rs.population), 7);
    if (week) total = { food: total.food + week.food, materials: total.materials + week.materials, iron: total.iron + week.iron, gold: total.gold + week.gold };
    return `<tr><td><a href="#" data-goto="${esc(rid)}">${esc(REGIONS.get(rid)!.name)}</a></td><td>${week ? costText(week, '–') : '<i>occupied</i>'}</td></tr>`;
  }).join('');
  return `
    <h4>Province of ${esc(pdef.name)}</h4>
    <table class="kv">
      <tr><td>Production</td><td>${costText(total, '–')} / week</td></tr>
      <tr><td>Waiting in the city</td><td>${costText(prov.waiting!, 'nothing yet')}</td></tr>
      <tr><td>Monthly transfer</td><td>day ${prov.transferDay} (today is day ${month.day})</td></tr>
    </table>
    <h4>Regions (per week)</h4>
    <table class="kv">${rows}</table>

    <h4>Buildings <span class="tag">placeholder list</span></h4>
    <table class="buildings">
      ${Object.values(BUILDING_TYPES).map((t) => {
        const lvl = b[t.id] ?? 0;
        const order = building.find((o) => o.building === t.id);
        const next = lvl + 1;
        const btn = order
          ? `<span class="muted">→ ${order.level} on ${esc(formatDate(order.completeDay))}</span>`
          : next <= t.maxLevel
            ? `<button class="small" data-build="${esc(t.id)}" title="${esc(costText(scaleResources(t.costLevel1, next)))} · ${t.buildDaysLevel1 * next} days">Build ${next}</button>`
            : '<span class="muted">max</span>';
        return `<tr title="${esc(t.description)}"><td>${esc(t.name.replace(' (placeholder)', ''))}${t.inactive ? ' <span class="tag">later</span>' : ''}</td><td>${lvl}</td><td>${btn}</td></tr>`;
      }).join('')}
    </table>
    <p class="muted">Hover a building to see what it does.</p>`;
}

function cityArmyHtml(s: MatchSnapshot, provinceId: string) {
  const pdef = PROVINCES.get(provinceId)!;
  const prov = s.provinces.find((p) => p.id === provinceId)!;
  const b = prov.buildings!;
  const garrison = s.armies.find((a) => a.status === 'garrison' && a.region === pdef.capitalRegion && a.nation === store.nation);
  const pop = pdef.regions.reduce((sum, rid) => sum + (s.regions.find((r) => r.id === rid)?.population ?? 0), 0);
  const pending = s.recruitOrders.filter((o) => o.province === provinceId);
  const me = store.nation;
  const pool = recruitableNow({
    provincePopulation: pop,
    provincePending: pending.reduce((x, o) => x + o.count, 0),
    nationPopulation: s.regions.filter((r) => r.owner === me).reduce((x, r) => x + r.population, 0),
    nationSoldiers: s.armies.filter((a) => a.nation === me).reduce((x, a) => x + a.size, 0),
    nationPending: s.recruitOrders.reduce((x, o) => x + o.count, 0),
  });
  const freeGenerals = s.generals.filter((g) => g.alive && !s.armies.some((a) => a.general?.id === g.id));
  const here = s.armies.filter((a) => a.nation === me && a.status !== 'garrison' && pdef.regions.includes(a.region));

  return `
    <h4>Recruit <span class="tag">placeholder units</span></h4>
    <div class="recruit">
      <select id="rtype">${Object.values(UNIT_TYPES).map((u) => {
        const ok = (b[u.requires.building] ?? 0) >= u.requires.level;
        return `<option value="${esc(u.id)}" ${ok ? '' : 'disabled'}>${esc(u.name.replace(' (placeholder)', ''))}${ok ? '' : ` (needs ${esc(BUILDING_TYPES[u.requires.building].name.replace(' (placeholder)', ''))} ${u.requires.level})`}</option>`;
      }).join('')}</select>
      <input id="rcount" type="number" min="10" step="10" value="100" />
      <button id="rgo">Recruit</button>
      <div id="rcost" class="muted"></div>
      <div class="muted">Recruitable now: ${fmt(pool)} (10% of the people, nation-wide and in this province)</div>
    </div>
    ${pending.length ? `<ul class="list">${pending.map((o) => `<li>${o.count} ${esc(UNIT_TYPES[o.unitType].name.replace(' (placeholder)', ''))} · ready ${esc(formatDate(o.completeDay))}</li>`).join('')}</ul>` : ''}

    <h4>Garrison</h4>
    ${garrison && garrison.units?.length ? `
      <table class="kv">${garrison.units.map((u) => `<tr><td>${esc(UNIT_TYPES[u.type].name.replace(' (placeholder)', ''))}</td><td>${fmt(u.count)}</td><td><input type="number" class="take" data-type="${esc(u.type)}" min="0" max="${u.count}" step="10" value="0"/></td></tr>`).join('')}</table>
      <div class="form">
        <select id="gen">${freeGenerals.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
        <button id="form" ${freeGenerals.length ? '' : 'disabled'}>Form army</button>
      </div>
      ${freeGenerals.length ? '' : '<p class="muted">All your generals already lead armies.</p>'}`
      : '<p class="muted">No soldiers in the garrison.</p>'}

    <h4>Your armies in ${esc(pdef.name)}</h4>
    ${here.length ? `<ul class="list">${here.map((a) => `<li><a href="#" data-army="${a.id}">${esc(a.name)}</a> · ${fmt(a.size)} · ${esc(a.status)}</li>`).join('')}</ul>` : '<p class="muted">None.</p>'}
  `;
}

function wireRegion(s: MatchSnapshot, id: string) {
  const panel = $('panel');
  panel.querySelectorAll<HTMLAnchorElement>('[data-goto]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      store.select({ kind: 'region', id: a.dataset.goto! });
    }),
  );
  panel.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((t) =>
    t.addEventListener('click', () => {
      store.cityTab = t.dataset.tab as 'economy' | 'army';
      store.emit();
    }),
  );
  panel.querySelectorAll<HTMLAnchorElement>('[data-army]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      store.select({ kind: 'army', id: Number(a.dataset.army) });
    }),
  );
  const provinceId = REGIONS.get(id)!.province;
  panel.querySelectorAll<HTMLButtonElement>('[data-build]').forEach((b) =>
    b.addEventListener('click', () => act(store.call('build', { province: provinceId, building: b.dataset.build! }), 'Construction started.')),
  );
  const rtype = panel.querySelector<HTMLSelectElement>('#rtype');
  const rcount = panel.querySelector<HTMLInputElement>('#rcount');
  if (rtype && rcount) {
    const first = [...rtype.options].find((o) => !o.disabled);
    if (first && rtype.selectedOptions[0]?.disabled) rtype.value = first.value;
    const update = () => {
      const u = UNIT_TYPES[rtype.value];
      $('rcost').textContent = `Cost: ${costText(scaleResources(u.costPer100, Number(rcount.value) / 100))} · ${u.recruitDays} days`;
    };
    rtype.addEventListener('change', update);
    rcount.addEventListener('input', update);
    update();
    $('rgo').addEventListener('click', () =>
      act(store.call('recruit', { province: provinceId, unitType: rtype.value, count: Number(rcount.value) }), 'Recruits are training.'));
  }
  panel.querySelector('#form')?.addEventListener('click', () => {
    const units = [...panel.querySelectorAll<HTMLInputElement>('.take')].map((i) => ({ type: i.dataset.type!, count: Number(i.value) }));
    const generalId = Number(($('gen') as HTMLSelectElement).value);
    void act(store.call('formArmy', { province: provinceId, generalId, units }), 'Army formed. Select it on the map to march.');
  });
  void s;
}

function etaDays(a: ArmyState): number | null {
  if (!a.path?.length || !a.units) return null;
  const speed = Math.min(...a.units.map((u) => UNIT_TYPES[u.type].speedKmPerDay)) * (a.forcedMarch ? 1.5 : 1);
  let d = 0;
  let from = a.region;
  a.path.forEach((to, i) => {
    const e = edgeDays(from, to, speed);
    d += i === 0 ? e * (1 - (a.progress ?? 0)) : e;
    from = to;
  });
  return d;
}

function armyHtml(s: MatchSnapshot, a: ArmyState) {
  const here = REGIONS.get(a.region)!;
  if (a.nation !== store.nation) {
    return `<h3>${esc(a.name)}</h3><table class="kv">
      <tr><td>Nation</td><td>${chip(a.nation)}</td></tr>
      <tr><td>Size</td><td>about ${fmt(a.size)}</td></tr>
      <tr><td>Where</td><td>${esc(here.name)}</td></tr></table>
      <p class="muted">Spies (milestone 2) will reveal more.</p>`;
  }
  const eta = etaDays(a);
  const dest = a.path?.length ? REGIONS.get(a.path[a.path.length - 1])!.name : null;
  const pdef = PROVINCES.get(here.province)!;
  const inOwnCity = pdef.capitalRegion === a.region && s.provinces.find((p) => p.id === pdef.id)?.owner === store.nation;
  const bar = (v: number | null) => `<span class="bar"><span style="width:${v ?? 0}%"></span></span> ${v ?? '?'}`;
  return `
    <h3>${esc(a.name)}</h3>
    <div class="sub">${a.general ? `Led by ${esc(a.general.name)}` : '<b>No general</b> (−30% in the field)'} · ${esc(a.status)}</div>
    <table class="kv">
      <tr><td>Where</td><td><a href="#" data-goto="${esc(a.region)}">${esc(here.name)}</a></td></tr>
      ${dest ? `<tr><td>Marching to</td><td>${esc(dest)} · about ${Math.ceil(eta ?? 0)} days</td></tr>` : ''}
      <tr><td>Stamina</td><td>${bar(a.stamina)}</td></tr>
      <tr><td>Morale</td><td>${bar(a.morale)}</td></tr>
      <tr><td>Supplies</td><td>🌾 ${fmt(a.supplies ?? 0)} <small class="muted">(${a.size ? Math.floor((a.supplies ?? 0) / (a.size * 0.02)) : 0} days)</small></td></tr>
    </table>
    <h4>Soldiers (${fmt(a.size)})</h4>
    <table class="kv">${(a.units ?? []).map((u) => `<tr><td>${esc(UNIT_TYPES[u.type].name.replace(' (placeholder)', ''))}</td><td>${fmt(u.count)}</td></tr>`).join('')}</table>
    <h4>Orders</h4>
    <label class="check"><input type="checkbox" id="forced" ${store.forcedMarch ? 'checked' : ''}/> Forced march (+50% speed, more tiring)</label>
    <label class="check"><input type="checkbox" id="attack" ${store.attackOnArrival ? 'checked' : ''}/> Attack enemies on arrival (otherwise stop before them)</label>
    <div class="buttons">
      <button id="move" ${a.status === 'battle' ? 'disabled' : ''}>${store.pickingFor === a.id ? 'Click a region…' : 'Move'}</button>
      ${a.status === 'marching' ? '<button id="halt">Halt</button>' : ''}
      ${inOwnCity && a.status === 'idle' ? '<button id="disband">Join garrison</button>' : ''}
    </div>
    <p class="muted">Tip: with the army selected, right-click any region to march there.</p>`;
}

function wireArmy(a: ArmyState) {
  const panel = $('panel');
  panel.querySelectorAll<HTMLAnchorElement>('[data-goto]').forEach((el) =>
    el.addEventListener('click', (e) => {
      e.preventDefault();
      store.select({ kind: 'region', id: el.dataset.goto! });
    }),
  );
  panel.querySelector<HTMLInputElement>('#forced')?.addEventListener('change', (e) => (store.forcedMarch = (e.target as HTMLInputElement).checked));
  panel.querySelector<HTMLInputElement>('#attack')?.addEventListener('change', (e) => (store.attackOnArrival = (e.target as HTMLInputElement).checked));
  panel.querySelector('#move')?.addEventListener('click', () => {
    store.pickingFor = store.pickingFor === a.id ? null : a.id;
    store.emit();
  });
  panel.querySelector('#halt')?.addEventListener('click', () => act(store.call('halt', { armyId: a.id })));
  panel.querySelector('#disband')?.addEventListener('click', () => act(store.call('garrison', { armyId: a.id }), 'The army joins the garrison.'));
}

/* ---------------- event log ---------------- */

function renderLog(s: MatchSnapshot | null) {
  const log = $('log');
  if (!s) return void (log.innerHTML = '');
  log.innerHTML = s.events.slice(-6).reverse().map((e) => `<div><small>${esc(formatDate(e.day))}</small> ${esc(e.text)}</div>`).join('');
}

/* ---------------- research tree (placeholder) ---------------- */

// PLACEHOLDER: the research tree will be designed later. These branches only show
// the shape of the screen; nothing here can be researched yet.
const RESEARCH_PLACEHOLDER: { branch: string; nodes: string[] }[] = [
  { branch: 'Economy', nodes: ['Crop rotation', 'Guilds', 'Trade fairs'] },
  { branch: 'Military', nodes: ['Levies', 'Conscription (raise the 10% recruitable share)', 'Professional army'] },
  { branch: 'Logistics', nodes: ['Paved roads', 'Supply trains', 'Pontoon bridges'] },
  { branch: 'Dark arts of war', nodes: ['Scorched earth', 'Poisoned water'] },
];

export function showResearch() {
  const m = $('modal');
  m.innerHTML = `
    <div class="dialog research">
      <h2>🌳 Research tree <span class="tag">coming later</span></h2>
      <p class="muted">The research tree is still to be designed. This is a placeholder for where it will live.</p>
      <div class="tree">
        ${RESEARCH_PLACEHOLDER.map((b) => `
          <div class="branch">
            <h4>${esc(b.branch)}</h4>
            ${b.nodes.map((n) => `<div class="node">🔒 ${esc(n)}</div>`).join('<div class="link-line"></div>')}
          </div>`).join('')}
      </div>
      <button id="closeresearch">Close</button>
    </div>`;
  m.hidden = false;
  $('closeresearch').addEventListener('click', () => (m.hidden = true));
}

/* ---------------- wiring ---------------- */

let pickerShown = false;
export function startUi() {
  const render = () => {
    const s = store.snap;
    renderTopbar(s);
    // don't rebuild the panel while the player is typing in it
    const active = document.activeElement;
    if (!(active && $('panel').contains(active) && (active.tagName === 'INPUT' || active.tagName === 'SELECT'))) renderPanel(s);
    renderLog(s);
    if (s && !store.nation && !pickerShown && !localStorage.getItem('warfront.token')) {
      pickerShown = true;
      showNationPicker();
    }
  };
  store.on(render);
  $('research').addEventListener('click', showResearch);
  setInterval(() => renderTopbar(store.snap), 1000);
  render();
}
