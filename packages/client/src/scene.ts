// The map: regions coloured by owner, province and nation borders, cities,
// armies and battles. Pan by dragging, zoom with the wheel or trackpad.

import Phaser from 'phaser';
import { MAP, NATIONS, PROVINCES, REGIONS, UNIT_TYPES, findPath, type ArmyState, type Point } from '@warfront/shared';
import { store } from './state.ts';

const SEA = 0x6f93b4;
const LAND = 0xd8cfb4;

const hex = (c: string) => parseInt(c.replace('#', ''), 16);
const nationColor = (id: string) => hex(NATIONS.get(id)?.color ?? '#999999');

interface Edge { a: Point; b: Point; left: string; right: string | null }

/** All region edges, each once, with the regions on both sides (null = sea). */
function buildEdges(): Edge[] {
  const key = (p: Point) => `${p[0]},${p[1]}`;
  const seen = new Map<string, Edge>();
  for (const r of MAP.regions) {
    const poly = r.polygon;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const k1 = `${key(a)}|${key(b)}`, k2 = `${key(b)}|${key(a)}`;
      const other = seen.get(k2);
      if (other) other.right = r.id;
      else seen.set(k1, { a, b, left: r.id, right: null });
    }
  }
  return [...seen.values()];
}

/** Point-in-polygon with a bounding-box pre-check. */
const boxes = new Map(MAP.regions.map((r) => {
  const xs = r.polygon.map((p) => p[0]), ys = r.polygon.map((p) => p[1]);
  return [r.id, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]];
}));
function regionAt(x: number, y: number): string | null {
  for (const r of MAP.regions) {
    const [x0, y0, x1, y1] = boxes.get(r.id)!;
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    let inside = false;
    const p = r.polygon;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
    }
    if (inside) return r.id;
  }
  return null;
}

export class MapScene extends Phaser.Scene {
  private fills!: Phaser.GameObjects.Graphics;
  private borders!: Phaser.GameObjects.Graphics;
  private roads!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private armyLayer!: Phaser.GameObjects.Container;
  private labels: Phaser.GameObjects.Text[] = [];
  private edges = buildEdges();
  private hover: string | null = null;
  private dragStart: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;

  constructor() {
    super('map');
  }

  create() {
    const cam = this.cameras.main;
    cam.setBackgroundColor(SEA);
    cam.setBounds(-200, -200, MAP.width + 400, MAP.height + 400);

    const land = this.add.graphics();
    land.fillStyle(LAND, 1);
    for (const ring of MAP.land) land.fillPoints(ring.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);

    this.fills = this.add.graphics();
    this.borders = this.add.graphics();
    this.roads = this.add.graphics();
    this.overlay = this.add.graphics();
    this.armyLayer = this.add.container(0, 0);

    const mainCapitals = new Set(MAP.nations.map((n) => n.capitalProvince));
    for (const p of MAP.provinces) {
      const t = this.add.text(p.city.x + 4, p.city.y - 4, p.city.name, {
        fontFamily: 'Georgia, serif', fontSize: mainCapitals.has(p.id) ? '13px' : '11px', color: '#1b1b1b',
        stroke: '#f4ecd8', strokeThickness: 3, resolution: 2,
      }).setOrigin(0, 1);
      t.setData('main', mainCapitals.has(p.id));
      this.labels.push(t);
    }

    this.fitToNation();
    this.setupInput();
    store.on(() => this.redraw());
    this.scale.on('resize', () => this.redraw());
    this.redraw();
  }

  /** Centre the camera on the player's nation (or the whole map). */
  private fitToNation() {
    const cam = this.cameras.main;
    const nation = store.nation;
    const own = nation && store.snap ? store.snap.regions.filter((r) => r.owner === nation) : [];
    if (own.length) {
      const pts = own.map((r) => REGIONS.get(r.id)!.centroid);
      const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      cam.setZoom(1.4);
      cam.centerOn(cx, cy);
    } else {
      cam.setZoom(Math.min(cam.width / MAP.width, cam.height / MAP.height) * 1.1);
      cam.centerOn(MAP.width / 2, MAP.height / 2);
    }
  }

  private lastNation: string | null = null;

  private setupInput() {
    const cam = this.cameras.main;
    this.input.mouse?.disableContextMenu();
    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const before = cam.getWorldPoint(pointer.x, pointer.y);
      const zoom = Phaser.Math.Clamp(cam.zoom * Math.exp(-dy * 0.0015), 0.4, 6);
      cam.setZoom(zoom);
      const after = cam.getWorldPoint(pointer.x, pointer.y);
      cam.scrollX += before.x - after.x;
      cam.scrollY += before.y - after.y;
      this.redrawBorders();
      this.redrawArmies();
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragStart = { x: p.x, y: p.y, sx: cam.scrollX, sy: cam.scrollY, moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragStart && p.isDown) {
        const dx = p.x - this.dragStart.x, dy = p.y - this.dragStart.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) this.dragStart.moved = true;
        if (this.dragStart.moved) {
          cam.scrollX = this.dragStart.sx - dx / cam.zoom;
          cam.scrollY = this.dragStart.sy - dy / cam.zoom;
        }
        return;
      }
      const w = cam.getWorldPoint(p.x, p.y);
      const r = regionAt(w.x, w.y);
      if (r !== this.hover) {
        this.hover = r;
        this.drawOverlay();
      }
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const wasDrag = this.dragStart?.moved;
      this.dragStart = null;
      if (wasDrag) return;
      const w = cam.getWorldPoint(p.x, p.y);
      this.click(w.x, w.y, p.rightButtonReleased());
    });
  }

  private click(x: number, y: number, right: boolean) {
    const army = this.armyAt(x, y);
    const region = regionAt(x, y);
    const sel = store.selection;
    const marching = store.pickingFor ?? (right && sel?.kind === 'army' ? sel.id : null);
    if (marching !== null && region) {
      void this.orderMarch(marching, region);
      return;
    }
    if (army) store.select({ kind: 'army', id: army.id });
    else if (region) store.select({ kind: 'region', id: region });
    else store.select(null);
  }

  private async orderMarch(armyId: number, to: string) {
    const r = await store.call('march', { armyId, to, forced: store.forcedMarch, attackOnArrival: store.attackOnArrival });
    store.pickingFor = null;
    store.selection = { kind: 'army', id: armyId };
    if (!r.ok) window.dispatchEvent(new CustomEvent('toast', { detail: r.error }));
    store.emit();
  }

  private armyAt(x: number, y: number): ArmyState | null {
    const r = 9 / this.cameras.main.zoom;
    for (const [a, p] of this.armyPositions) if (Math.abs(p[0] - x) < r * 1.6 && Math.abs(p[1] - y) < r) return a;
    return null;
  }

  private armyPositions: [ArmyState, Point][] = [];

  /* ---------------- drawing ---------------- */

  redraw() {
    if (!this.fills) return;
    if (store.nation !== this.lastNation) {
      this.lastNation = store.nation;
      this.fitToNation();
    }
    this.redrawFills();
    this.redrawBorders();
    this.drawOverlay();
    this.redrawArmies();
  }

  private redrawFills() {
    const snap = store.snap;
    const g = this.fills.clear();
    if (!snap) return;
    for (const r of snap.regions) {
      const def = REGIONS.get(r.id)!;
      const pts = def.polygon.map(([x, y]) => new Phaser.Math.Vector2(x, y));
      g.fillStyle(nationColor(r.owner), 0.82);
      g.fillPoints(pts, true);
      if (r.occupier) {
        // stripes in the occupier's colour
        g.fillStyle(nationColor(r.occupier), 0.55);
        g.fillPoints(pts, true);
      }
    }
  }

  private redrawBorders() {
    const snap = store.snap;
    const g = this.borders.clear();
    if (!snap) return;
    const owner = new Map(snap.provinces.map((p) => [p.id, p.owner]));
    const z = this.cameras.main.zoom;
    const thin: Edge[] = [], prov: Edge[] = [], nat: Edge[] = [], coast: Edge[] = [];
    for (const e of this.edges) {
      if (!e.right) { coast.push(e); continue; }
      const pa = REGIONS.get(e.left)!.province, pb = REGIONS.get(e.right)!.province;
      if (pa === pb) thin.push(e);
      else if (owner.get(pa) !== owner.get(pb)) nat.push(e);
      else prov.push(e);
    }
    const stroke = (list: Edge[], width: number, color: number, alpha: number) => {
      g.lineStyle(width / z, color, alpha);
      for (const e of list) g.lineBetween(e.a[0], e.a[1], e.b[0], e.b[1]);
    };
    if (z > 1.1) stroke(thin, 0.6, 0x000000, 0.18);
    stroke(prov, 1, 0x2b2118, 0.45);
    stroke(coast, 1.2, 0x3b4b5c, 0.8);
    stroke(nat, 2.2, 0x1a1208, 0.9);

    // roads between towns: armies march along these
    const rg = this.roads.clear();
    const drawn = new Set<string>();
    for (const r of MAP.regions) {
      for (const n of r.roads) {
        const key = r.id < n ? `${r.id}|${n}` : `${n}|${r.id}`;
        if (drawn.has(key)) continue;
        drawn.add(key);
        const b = REGIONS.get(n)!.town;
        rg.lineStyle(3 / z, 0xf4ecd8, 0.55);
        rg.lineBetween(r.town[0], r.town[1], b[0], b[1]);
        rg.lineStyle(1.8 / z, 0x5a3a16, 0.95);
        rg.lineBetween(r.town[0], r.town[1], b[0], b[1]);
      }
    }
    // towns of non-capital regions
    for (const r of MAP.regions) {
      if (PROVINCES.get(r.province)!.capitalRegion === r.id) continue;
      rg.fillStyle(0x6b4a22, 1);
      rg.fillCircle(r.town[0], r.town[1], 1.6 / Math.sqrt(z));
    }

    // cities
    const mainCapitals = new Set(MAP.nations.map((n) => n.capitalProvince));
    for (const p of MAP.provinces) {
      const r = (mainCapitals.has(p.id) ? 4 : 2.6) / Math.sqrt(z);
      g.fillStyle(0x1b1b1b, 1);
      g.fillCircle(p.city.x, p.city.y, r + 0.8 / z);
      g.fillStyle(mainCapitals.has(p.id) ? 0xffd34d : 0xf4ecd8, 1);
      g.fillCircle(p.city.x, p.city.y, r);
    }
    for (const t of this.labels) {
      t.setScale(1 / Math.sqrt(z));
      t.setVisible(z > 0.9 || t.getData('main'));
    }
  }

  private drawOverlay() {
    const g = this.overlay.clear();
    const z = this.cameras.main.zoom;
    const outline = (id: string, color: number, width: number) => {
      g.lineStyle(width / z, color, 1);
      g.strokePoints(REGIONS.get(id)!.polygon.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    };
    if (this.hover) outline(this.hover, 0xffffff, 1.5);
    const sel = store.selection;
    if (sel?.kind === 'region') {
      const prov = PROVINCES.get(REGIONS.get(sel.id)!.province)!;
      for (const rid of prov.regions) outline(rid, 0xfff3b0, 1.2);
      outline(sel.id, 0xffe066, 3);
    }
    // planned route of the selected army, or a preview while picking a destination
    if (sel?.kind === 'army' && store.snap) {
      const a = store.snap.armies.find((x) => x.id === sel.id);
      let path = a?.path ?? null;
      if (a && store.pickingFor === a.id && this.hover && a.units) {
        const speed = Math.min(...a.units.map((u) => UNIT_TYPES[u.type].speedKmPerDay));
        path = findPath(a.region, this.hover, speed);
      }
      if (a && path?.length) {
        g.lineStyle(2.5 / z, store.pickingFor === a.id ? 0xffffff : 0xfff3b0, 0.95);
        const pts = [a.region, ...path].map((id) => REGIONS.get(id)!.town);
        for (let i = 0; i < pts.length - 1; i++) g.lineBetween(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        const end = pts[pts.length - 1];
        g.fillStyle(0xffffff, 1);
        g.fillCircle(end[0], end[1], 3.5 / z);
      }
    }
  }

  private redrawArmies() {
    const snap = store.snap;
    this.armyLayer.removeAll(true);
    this.armyPositions = [];
    if (!snap) return;
    const z = this.cameras.main.zoom;
    const s = 1 / Math.sqrt(z);
    const perRegion = new Map<string, number>();
    for (const a of snap.armies) {
      if (a.status === 'garrison') continue;
      let [x, y] = REGIONS.get(a.region)!.town;
      if (a.path?.length && a.progress) {
        const [nx, ny] = REGIONS.get(a.path[0])!.town;
        x += (nx - x) * a.progress;
        y += (ny - y) * a.progress;
      }
      const k = perRegion.get(a.region) ?? 0;
      perRegion.set(a.region, k + 1);
      y += k * 16 * s;
      this.armyPositions.push([a, [x, y]]);
      const mine = a.nation === store.nation;
      const selected = store.selection?.kind === 'army' && store.selection.id === a.id;
      const label = a.size >= 1000 ? `${(a.size / 1000).toFixed(1)}k` : `${a.size}`;
      const box = this.add.rectangle(0, 0, 34, 14, nationColor(a.nation), 1)
        .setStrokeStyle(selected ? 2.5 : 1.2, selected ? 0xffe066 : mine ? 0xffffff : 0x000000);
      const txt = this.add.text(0, 0, label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '10px', color: '#ffffff', stroke: '#000', strokeThickness: 2, resolution: 2,
      }).setOrigin(0.5);
      const c = this.add.container(x, y, [box, txt]).setScale(s);
      this.armyLayer.add(c);
    }
    for (const b of snap.battles) {
      const [x, y] = REGIONS.get(b.region)!.town;
      const t = this.add.text(x, y - 18 * s, '⚔', { fontSize: '20px', color: '#b00000', stroke: '#fff', strokeThickness: 3, resolution: 2 })
        .setOrigin(0.5).setScale(s);
      this.armyLayer.add(t);
    }
  }
}
