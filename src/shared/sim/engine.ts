/**
 * RUBE RELAY deterministic 2D physics engine.
 *
 * A small custom rigid-body layer rather than Matter.js: it must produce
 * bit-identical outcomes in the browser and on the Devvit server (which
 * re-simulates submitted solutions), and run under plain Node unit tests.
 *
 * Model
 *  - Dynamic: the ball (circle with spin, I = 2/5 m r²) and levers (bars on a
 *    fixed centre pivot). Everything else is static.
 *  - Each SIM_DT step runs TUNING.substeps sub-steps: forces → integrate →
 *    detect contacts → sequential impulses (normal + Coulomb friction with
 *    spin coupling) → positional correction → rolling resistance.
 *  - Conveyor belts and gear rims are "driven" surfaces: friction pulls the
 *    ball toward the surface velocity.
 *
 * Determinism: fixed dt, fixed iteration order (component order), no
 * Math.random, no clock reads.
 */
import {
  BALL_RADIUS,
  FLOOR_Y,
  GEAR_RADIUS,
  PHYSICS,
  WORLD_WIDTH,
  cloneComponent,
  combineComponents,
  componentLength,
  type BlueprintComponent,
  type MachineBlueprint,
  type Solution,
} from '../blueprint.ts';
import { DEG, footprintOf, toWorld } from '../geometry.ts';
import {
  MATERIALS,
  TUNING,
  basketBoxes,
  basketCaptureLocal,
  fanAccelAt,
  magnetAccelAt,
  materialOf,
  type Material,
} from './parts.ts';
import {
  SIM_DT,
  SIM_HZ,
  SIM_MAX_STEPS,
  STUCK_SPEED,
  STUCK_STEPS,
  SUCCESS_HOLD_STEPS,
  type BallState,
  type CreateSimulation,
  type PartRuntimeState,
  type RunToCompletion,
  type SimEvent,
  type SimOutcome,
  type SimResult,
  type SimSnapshot,
  type Simulation,
} from './types.ts';

type Role = 'solid' | 'conveyor' | 'gear' | 'bumper' | 'lever';

type Lever = {
  id: string;
  px: number;
  py: number;
  angle: number;
  omega: number;
  min: number;
  max: number;
  inertia: number;
};

type Collider = {
  id: string;
  kind: 'box' | 'circle';
  role: Role;
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  cos: number;
  sin: number;
  material: Material;
  /** Conveyor: signed belt speed along local +x. Gear: signed angular velocity (rad/s). */
  drive: number;
  lever: Lever | null;
};

type Fan = { id: string; comp: BlueprintComponent; cx: number; cy: number; cos: number; sin: number };
type Magnet = { id: string; cx: number; cy: number; sign: 1 | -1 };

type Contact = {
  col: Collider;
  nx: number;
  ny: number;
  depth: number;
  /** Contact point (on the surface). */
  px: number;
  py: number;
  restitution: number;
  friction: number;
  /** Surface velocity at the contact point for static driven surfaces. */
  svx: number;
  svy: number;
  /** Lever lever-arm (contact point - pivot) or zero. */
  rx: number;
  ry: number;
  lockLever: boolean;
  drive: boolean;
  skip: boolean;
  targetVn: number;
  jn: number;
  jt: number;
};

const BALL_INERTIA = 0.4 * TUNING.ballMass * BALL_RADIUS * BALL_RADIUS;
const INV_M = 1 / TUNING.ballMass;
const BUMPER_COOLDOWN_STEPS = Math.ceil((PHYSICS.bumperCooldownMs * SIM_HZ) / 1000);

function cross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

class Engine implements Simulation {
  outcome: SimOutcome | null = null;

  private readonly comps: BlueprintComponent[];
  private readonly colliders: Collider[] = [];
  private readonly levers: Lever[] = [];
  private readonly fans: Fan[] = [];
  private readonly magnets: Magnet[] = [];
  private readonly parts = new Map<string, PartRuntimeState>();
  private readonly bumperLast = new Map<string, number>();
  private readonly lastImpact = new Map<string, number>();
  private events: SimEvent[] = [];

  private basket: BlueprintComponent | null = null;
  private bx = 0;
  private by = 0;
  private vx = 0;
  private vy = 0;
  private spin = 0;
  private ballAngle = 0;

  private steps = 0;
  private hold = 0;
  private stuck = 0;
  private wasInBasket = false;
  private zonesPrev = new Set<string>();
  private zonesNow = new Set<string>();
  private touchPrev = new Set<string>();
  private touchNow = new Set<string>();

  constructor(components: readonly BlueprintComponent[], startId: string | null, targetId: string | null) {
    this.comps = components.map(cloneComponent);
    const ball =
      this.comps.find((c) => c.id === startId && c.type === 'ball') ?? this.comps.find((c) => c.type === 'ball');
    this.basket =
      this.comps.find((c) => c.id === targetId && c.type === 'basket') ??
      this.comps.find((c) => c.type === 'basket') ??
      null;

    this.addFloor();
    for (const c of this.comps) {
      const angle = c.type === 'ball' || c.type === 'gear' ? 0 : c.rotation * DEG;
      this.parts.set(c.id, { angle, phase: 0, active: false, compress: 0 });
      if (c.type === 'ball') continue;
      this.addPart(c);
    }

    if (ball) {
      const p = toWorld(ball);
      this.bx = p.x;
      this.by = p.y;
    } else {
      this.finish('ball_lost');
    }
  }

  // -------------------------------------------------------------------------
  // World construction
  // -------------------------------------------------------------------------
  private addFloor(): void {
    const hh = TUNING.floorThickness / 2;
    this.colliders.push({
      id: '__floor',
      kind: 'box',
      role: 'solid',
      cx: WORLD_WIDTH / 2,
      cy: FLOOR_Y + hh,
      hw: WORLD_WIDTH / 2,
      hh,
      cos: 1,
      sin: 0,
      material: 'wood',
      drive: 0,
      lever: null,
    });
  }

  private addBox(c: BlueprintComponent, role: Role, drive = 0, lever: Lever | null = null): void {
    const f = footprintOf(c);
    this.colliders.push({
      id: c.id,
      kind: 'box',
      role,
      cx: f.cx,
      cy: f.cy,
      hw: f.hw,
      hh: f.hh,
      cos: Math.cos(f.angle),
      sin: Math.sin(f.angle),
      material: materialOf(c),
      drive,
      lever,
    });
  }

  private addPart(c: BlueprintComponent): void {
    switch (c.type) {
      case 'ramp':
      case 'crate':
        this.addBox(c, 'solid');
        return;
      case 'bumper':
        this.addBox(c, 'bumper');
        return;
      case 'conveyor':
        this.addBox(c, 'conveyor', PHYSICS.conveyorSpeed * (c.config?.direction ?? 1));
        return;
      case 'fan': {
        this.addBox(c, 'solid');
        const f = footprintOf(c);
        this.fans.push({ id: c.id, comp: c, cx: f.cx, cy: f.cy, cos: Math.cos(f.angle), sin: Math.sin(f.angle) });
        return;
      }
      case 'magnet': {
        this.addBox(c, 'solid');
        const p = toWorld(c);
        this.magnets.push({ id: c.id, cx: p.x, cy: p.y, sign: c.config?.mode === 'repel' ? -1 : 1 });
        return;
      }
      case 'gear': {
        const p = toWorld(c);
        const dir = c.config?.direction === -1 ? -1 : 1;
        this.colliders.push({
          id: c.id,
          kind: 'circle',
          role: 'gear',
          cx: p.x,
          cy: p.y,
          hw: GEAR_RADIUS,
          hh: GEAR_RADIUS,
          cos: 1,
          sin: 0,
          material: 'metal',
          drive: (dir * PHYSICS.gearSurfaceSpeed) / GEAR_RADIUS,
          lever: null,
        });
        return;
      }
      case 'lever': {
        const p = toWorld(c);
        const rest = c.rotation * DEG;
        const lim = PHYSICS.leverMaxAngleDeg * DEG;
        const len = componentLength(c);
        const lever: Lever = {
          id: c.id,
          px: p.x,
          py: p.y,
          angle: rest,
          omega: 0,
          min: rest - lim,
          max: rest + lim,
          inertia: (TUNING.leverMass * len * len) / 12,
        };
        this.levers.push(lever);
        this.addBox(c, 'lever', 0, lever);
        return;
      }
      case 'basket':
        for (const b of basketBoxes(c)) {
          this.colliders.push({
            id: c.id,
            kind: 'box',
            role: 'solid',
            cx: b.cx,
            cy: b.cy,
            hw: b.hw,
            hh: b.hh,
            cos: Math.cos(b.angle),
            sin: Math.sin(b.angle),
            material: 'metal',
            drive: 0,
            lever: null,
          });
        }
        return;
      case 'ball':
        return;
    }
  }

  // -------------------------------------------------------------------------
  // Stepping
  // -------------------------------------------------------------------------
  step(): void {
    if (this.outcome) return;
    this.steps++;
    this.zonesNow = new Set();
    this.touchNow = new Set();
    const h = SIM_DT / TUNING.substeps;
    for (let i = 0; i < TUNING.substeps; i++) this.substep(h);
    this.ballAngle = this.wrap(this.ballAngle);
    this.updateParts();
    this.checkOutcome();
    this.zonesPrev = this.zonesNow;
    this.touchPrev = this.touchNow;
  }

  private wrap(a: number): number {
    const tau = Math.PI * 2;
    return a - Math.floor(a / tau) * tau;
  }

  private substep(h: number): void {
    // Forces.
    this.vy += PHYSICS.gravity * h;
    for (const f of this.fans) {
      const dx = this.bx - f.cx;
      const dy = this.by - f.cy;
      const lx = dx * f.cos + dy * f.sin;
      const ly = -dx * f.sin + dy * f.cos;
      const a = fanAccelAt(f.comp, { x: lx, y: ly });
      if (a > 0) {
        this.vx += f.cos * a * h;
        this.vy += f.sin * a * h;
        this.zonesNow.add(f.id);
      }
    }
    for (const m of this.magnets) {
      const dx = m.cx - this.bx;
      const dy = m.cy - this.by;
      const d = Math.sqrt(dx * dx + dy * dy);
      const a = magnetAccelAt(d);
      if (a > 0) {
        this.vx += ((m.sign * dx) / d) * a * h;
        this.vy += ((m.sign * dy) / d) * a * h;
        this.zonesNow.add(m.id);
      }
    }
    this.capSpeed();

    // Integrate.
    this.bx += this.vx * h;
    this.by += this.vy * h;
    this.ballAngle += this.spin * h;
    for (const l of this.levers) this.integrateLever(l, h);

    // Contacts.
    const contacts: Contact[] = [];
    for (const col of this.colliders) {
      const c = this.detect(col);
      if (c) contacts.push(c);
    }
    if (contacts.length === 0) return;
    this.solve(contacts);

    // Positional correction (ball only; static and pivoted bodies stay put).
    for (const c of contacts) {
      const corr = Math.max(0, c.depth - TUNING.slop) * TUNING.correction;
      this.bx += c.nx * corr;
      this.by += c.ny * corr;
    }
    this.rollingResistance(contacts, h);
    this.capSpeed();
  }

  private capSpeed(): void {
    const s2 = this.vx * this.vx + this.vy * this.vy;
    const max = TUNING.maxBallSpeed;
    if (s2 > max * max) {
      const k = max / Math.sqrt(s2);
      this.vx *= k;
      this.vy *= k;
    }
    const maxSpin = max / BALL_RADIUS;
    if (this.spin > maxSpin) this.spin = maxSpin;
    else if (this.spin < -maxSpin) this.spin = -maxSpin;
  }

  private integrateLever(l: Lever, h: number): void {
    l.omega *= Math.max(0, 1 - TUNING.leverAngularDamping * h);
    const maxW = TUNING.leverMaxAngularSpeed;
    if (l.omega > maxW) l.omega = maxW;
    else if (l.omega < -maxW) l.omega = -maxW;
    l.angle += l.omega * h;
    if (l.angle > l.max) {
      l.angle = l.max;
      if (l.omega > 0) l.omega = -l.omega * TUNING.leverStopRestitution;
    } else if (l.angle < l.min) {
      l.angle = l.min;
      if (l.omega < 0) l.omega = -l.omega * TUNING.leverStopRestitution;
    }
    for (const col of this.colliders) {
      if (col.lever === l) {
        col.cos = Math.cos(l.angle);
        col.sin = Math.sin(l.angle);
      }
    }
  }

  private detect(col: Collider): Contact | null {
    const R = BALL_RADIUS;
    let nx: number;
    let ny: number;
    let depth: number;
    let px: number;
    let py: number;
    if (col.kind === 'circle') {
      const dx = this.bx - col.cx;
      const dy = this.by - col.cy;
      const d = Math.sqrt(dx * dx + dy * dy);
      const r = col.hw + R;
      if (d >= r) return null;
      if (d < 1e-9) {
        nx = 0;
        ny = -1;
      } else {
        nx = dx / d;
        ny = dy / d;
      }
      depth = r - d;
      px = col.cx + nx * col.hw;
      py = col.cy + ny * col.hw;
    } else {
      const dx = this.bx - col.cx;
      const dy = this.by - col.cy;
      const lx = dx * col.cos + dy * col.sin;
      const ly = -dx * col.sin + dy * col.cos;
      const qx = Math.max(-col.hw, Math.min(col.hw, lx));
      const qy = Math.max(-col.hh, Math.min(col.hh, ly));
      let lnx: number;
      let lny: number;
      let qlx = qx;
      let qly = qy;
      const ex = lx - qx;
      const ey = ly - qy;
      const d2 = ex * ex + ey * ey;
      if (d2 > 1e-12) {
        if (d2 >= R * R) return null;
        const d = Math.sqrt(d2);
        lnx = ex / d;
        lny = ey / d;
        depth = R - d;
      } else {
        // Centre inside the box: push out along the axis of least penetration.
        const penX = col.hw - Math.abs(lx);
        const penY = col.hh - Math.abs(ly);
        if (penX < penY) {
          lnx = lx >= 0 ? 1 : -1;
          lny = 0;
          depth = penX + R;
          qlx = lnx * col.hw;
        } else {
          lnx = 0;
          lny = ly >= 0 ? 1 : -1;
          depth = penY + R;
          qly = lny * col.hh;
        }
      }
      nx = lnx * col.cos - lny * col.sin;
      ny = lnx * col.sin + lny * col.cos;
      px = col.cx + qlx * col.cos - qly * col.sin;
      py = col.cy + qlx * col.sin + qly * col.cos;
    }

    const mat = MATERIALS[col.material];
    const contact: Contact = {
      col,
      nx,
      ny,
      depth,
      px,
      py,
      restitution: mat.restitution,
      friction: mat.friction,
      svx: 0,
      svy: 0,
      rx: 0,
      ry: 0,
      lockLever: false,
      drive: false,
      skip: false,
      targetVn: 0,
      jn: 0,
      jt: 0,
    };

    if (col.role === 'gear') {
      contact.drive = true;
      contact.friction = TUNING.driveFriction;
      const rx = px - col.cx;
      const ry = py - col.cy;
      contact.svx = -col.drive * ry;
      contact.svy = col.drive * rx;
      this.touchNow.add(col.id);
    } else if (col.role === 'conveyor') {
      // Belt loop: top face (local -y) moves along +x * drive, bottom face the other way.
      const upDot = -(nx * -col.sin + ny * col.cos);
      if (Math.abs(upDot) > 0.5) {
        const s = upDot > 0 ? col.drive : -col.drive;
        contact.drive = true;
        contact.friction = TUNING.driveFriction;
        contact.svx = col.cos * s;
        contact.svy = col.sin * s;
        this.touchNow.add(col.id);
      }
    } else if (col.role === 'bumper') {
      const upx = col.sin;
      const upy = -col.cos;
      if (nx * upx + ny * upy > 0.7) {
        const last = this.bumperLast.get(col.id);
        if (last === undefined || this.steps - last >= BUMPER_COOLDOWN_STEPS) {
          const vn = this.vx * upx + this.vy * upy;
          const launch = PHYSICS.bumperLaunchSpeed;
          this.vx += (launch - vn) * upx;
          this.vy += (launch - vn) * upy;
          this.bumperLast.set(col.id, this.steps);
          const st = this.parts.get(col.id);
          if (st) st.compress = 1;
          this.events.push({ type: 'bumper', step: this.steps, partId: col.id, material: 'rubber', strength: launch });
          contact.skip = true;
        }
      }
    } else if (col.role === 'lever' && col.lever) {
      const l = col.lever;
      contact.rx = px - l.px;
      contact.ry = py - l.py;
      // Angular impulse on the lever from a positive normal impulse is -(r × n) / I.
      const dir = -cross(contact.rx, contact.ry, nx, ny);
      const eps = 1e-6;
      contact.lockLever = (l.angle >= l.max - eps && dir > 0) || (l.angle <= l.min + eps && dir < 0);
      contact.svx = -l.omega * contact.ry;
      contact.svy = l.omega * contact.rx;
      this.touchNow.add(col.id);
    }
    return contact;
  }

  private solve(contacts: Contact[]): void {
    const R = BALL_RADIUS;
    for (const c of contacts) {
      if (c.skip) continue;
      const vn = (this.vx - c.svx) * c.nx + (this.vy - c.svy) * c.ny;
      c.targetVn = vn < -TUNING.bounceThreshold ? -c.restitution * vn : 0;
      if (-vn > TUNING.impactMinSpeed) this.impact(c.col, -vn);
    }
    for (let it = 0; it < TUNING.solverIterations; it++) {
      for (const c of contacts) {
        if (c.skip) continue;
        const l = c.col.lever;
        const useLever = l !== null && !c.lockLever;
        if (l) {
          c.svx = -l.omega * c.ry;
          c.svy = l.omega * c.rx;
        }
        // Normal.
        const rn = cross(c.rx, c.ry, c.nx, c.ny);
        const kN = INV_M + (useLever && l ? (rn * rn) / l.inertia : 0);
        const vn = (this.vx - c.svx) * c.nx + (this.vy - c.svy) * c.ny;
        let dj = (c.targetVn - vn) / kN;
        const jnNew = Math.max(0, c.jn + dj);
        dj = jnNew - c.jn;
        c.jn = jnNew;
        this.vx += dj * c.nx * INV_M;
        this.vy += dj * c.ny * INV_M;
        if (useLever && l) l.omega -= (dj * rn) / l.inertia;

        // Friction along t = (-ny, nx).
        const tx = -c.ny;
        const ty = c.nx;
        if (l) {
          c.svx = -l.omega * c.ry;
          c.svy = l.omega * c.rx;
        }
        const spinTerm = c.drive ? 0 : this.spin * R;
        const vt = (this.vx - c.svx) * tx + (this.vy - c.svy) * ty - spinTerm;
        const rt = cross(c.rx, c.ry, tx, ty);
        const kT =
          INV_M + (c.drive ? 0 : (R * R) / BALL_INERTIA) + (useLever && l ? (rt * rt) / l.inertia : 0);
        let djt = -vt / kT;
        const maxF = c.friction * c.jn;
        const jtNew = Math.max(-maxF, Math.min(maxF, c.jt + djt));
        djt = jtNew - c.jt;
        c.jt = jtNew;
        this.vx += djt * tx * INV_M;
        this.vy += djt * ty * INV_M;
        if (!c.drive) this.spin -= (R * djt) / BALL_INERTIA;
        if (useLever && l) l.omega -= (djt * rt) / l.inertia;
      }
    }
    // Driven surfaces: the ball rides without slipping, so spin matches the surface.
    for (const c of contacts) {
      if (!c.drive || c.skip || c.jn <= 0) continue;
      const tx = -c.ny;
      const ty = c.nx;
      this.spin = ((this.vx - c.svx) * tx + (this.vy - c.svy) * ty) / R;
    }
  }

  private rollingResistance(contacts: Contact[], h: number): void {
    let best: Contact | null = null;
    for (const c of contacts) {
      if (c.skip || c.drive || c.jn <= 0) continue;
      if (!best || c.jn > best.jn) best = c;
    }
    if (!best) return;
    const tx = -best.ny;
    const ty = best.nx;
    const vt = (this.vx - best.svx) * tx + (this.vy - best.svy) * ty;
    const dec = TUNING.rollingDecel * h;
    const nvt = Math.abs(vt) <= dec ? 0 : vt - Math.sign(vt) * dec;
    this.vx += (nvt - vt) * tx;
    this.vy += (nvt - vt) * ty;
    const ds = dec / BALL_RADIUS;
    this.spin = Math.abs(this.spin) <= ds ? 0 : this.spin - Math.sign(this.spin) * ds;
  }

  private impact(col: Collider, speed: number): void {
    const key = col.id;
    const last = this.lastImpact.get(key);
    if (last !== undefined && this.steps - last < TUNING.impactThrottleSteps) return;
    this.lastImpact.set(key, this.steps);
    const strength = Math.round(speed);
    if (col.id === '__floor') {
      this.events.push({ type: 'impact', step: this.steps, material: 'wood', strength });
      return;
    }
    this.events.push({ type: 'impact', step: this.steps, partId: col.id, material: col.material, strength });
    if (col.role === 'lever') this.events.push({ type: 'lever_hit', step: this.steps, partId: col.id, strength });
  }

  // -------------------------------------------------------------------------
  // Runtime state, events and outcome
  // -------------------------------------------------------------------------
  private updateParts(): void {
    for (const c of this.comps) {
      const st = this.parts.get(c.id);
      if (!st) continue;
      switch (c.type) {
        case 'ball':
          st.angle = this.ballAngle;
          break;
        case 'fan': {
          const on = this.zonesNow.has(c.id);
          st.active = on;
          st.phase = this.wrap(st.phase + (on ? TUNING.fanSpinRate : TUNING.fanSpinRate * 0.75) * SIM_DT);
          if (on && !this.zonesPrev.has(c.id)) this.events.push({ type: 'fan_enter', step: this.steps, partId: c.id });
          break;
        }
        case 'magnet': {
          const on = this.zonesNow.has(c.id);
          st.active = on;
          st.phase = this.wrap(st.phase + TUNING.magnetPulseRate * SIM_DT);
          if (on && !this.zonesPrev.has(c.id)) {
            this.events.push({ type: 'magnet_enter', step: this.steps, partId: c.id, material: 'metal' });
          }
          break;
        }
        case 'gear': {
          const dir = c.config?.direction === -1 ? -1 : 1;
          st.phase = this.wrap(st.phase + ((dir * PHYSICS.gearSurfaceSpeed) / GEAR_RADIUS) * SIM_DT);
          st.active = this.touchNow.has(c.id);
          if (st.active && !this.touchPrev.has(c.id)) {
            this.events.push({ type: 'gear_contact', step: this.steps, partId: c.id, material: 'metal' });
          }
          break;
        }
        case 'conveyor': {
          const dir = c.config?.direction === -1 ? -1 : 1;
          // Belt offset in world units, wrapped to keep numbers small.
          st.phase = (st.phase + dir * PHYSICS.conveyorSpeed * SIM_DT) % 1000;
          st.active = this.touchNow.has(c.id);
          if (st.active && !this.touchPrev.has(c.id)) {
            this.events.push({ type: 'conveyor_contact', step: this.steps, partId: c.id, material: 'rubber' });
          }
          break;
        }
        case 'bumper':
          st.compress = Math.max(0, st.compress - TUNING.bumperCompressDecayPerStep);
          st.active = st.compress > 0;
          break;
        case 'lever': {
          const l = this.levers.find((x) => x.id === c.id);
          if (l) st.angle = l.angle;
          st.active = this.touchNow.has(c.id);
          break;
        }
        case 'basket':
          st.active = this.wasInBasket;
          break;
        default:
          break;
      }
    }
  }

  private inBasket(): boolean {
    const b = this.basket;
    if (!b) return false;
    const f = footprintOf(b);
    const cos = Math.cos(f.angle);
    const sin = Math.sin(f.angle);
    const dx = this.bx - f.cx;
    const dy = this.by - f.cy;
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    const r = basketCaptureLocal();
    return lx > r.minX && lx < r.maxX && ly > r.minY && ly < r.maxY;
  }

  private checkOutcome(): void {
    const inside = this.inBasket();
    if (inside) {
      if (!this.wasInBasket && this.basket) {
        this.events.push({ type: 'basket_enter', step: this.steps, partId: this.basket.id });
      }
      this.hold++;
    } else {
      this.hold = 0;
    }
    this.wasInBasket = inside;
    const basketState = this.basket ? this.parts.get(this.basket.id) : undefined;
    if (basketState) basketState.active = inside;

    if (this.hold >= SUCCESS_HOLD_STEPS) return this.finish('success');
    if (
      !Number.isFinite(this.bx) ||
      !Number.isFinite(this.by) ||
      this.bx < TUNING.lostMinX ||
      this.bx > TUNING.lostMaxX ||
      this.by > TUNING.lostMaxY
    ) {
      return this.finish('ball_lost');
    }
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (speed < STUCK_SPEED && !inside) {
      this.stuck++;
      if (this.stuck >= STUCK_STEPS) return this.finish('stuck');
    } else {
      this.stuck = 0;
    }
    if (this.steps >= SIM_MAX_STEPS) this.finish('timeout');
  }

  private finish(result: SimResult): void {
    this.outcome = { result, elapsedMs: Math.round((this.steps * 1000) / SIM_HZ), steps: this.steps };
    if (result === 'success') {
      const ev: SimEvent = { type: 'success', step: this.steps };
      if (this.basket) ev.partId = this.basket.id;
      this.events.push(ev);
    } else {
      this.events.push({ type: 'fail', step: this.steps });
    }
  }

  snapshot(): SimSnapshot {
    const ball: BallState = { x: this.bx, y: this.by, vx: this.vx, vy: this.vy, angle: this.ballAngle };
    const parts: Record<string, PartRuntimeState> = {};
    for (const [id, st] of this.parts) parts[id] = { ...st };
    return { step: this.steps, timeMs: Math.round((this.steps * 1000) / SIM_HZ), ball, parts };
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}

export const createSimulation: CreateSimulation = (blueprint: MachineBlueprint, solution?: Solution | null) =>
  new Engine(combineComponents(blueprint, solution), blueprint.startComponentId, blueprint.targetComponentId);

export const runToCompletion: RunToCompletion = (blueprint: MachineBlueprint, solution?: Solution | null) => {
  const sim = createSimulation(blueprint, solution);
  // SIM_MAX_STEPS guarantees termination; the extra bound is defensive.
  for (let i = 0; i <= SIM_MAX_STEPS && !sim.outcome; i++) {
    sim.step();
    sim.drainEvents();
  }
  const out = sim.outcome;
  if (out) return out;
  return { result: 'timeout', elapsedMs: Math.round((SIM_MAX_STEPS * 1000) / SIM_HZ), steps: SIM_MAX_STEPS };
};

