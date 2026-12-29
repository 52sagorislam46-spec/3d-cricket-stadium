export let MAX_MATCH_BALLS = 12;
export let MAX_WICKETS = 10;
// ===== ধাপ ৪: টার্গেট ও কে ব্যাট করছে =====
export let MATCH_TARGET = 0; // ০ = টার্গেট নেই (প্রথম ইনিংস)
export let USER_BATTING = true; // false = আপনি বল করছেন, কম্পিউটার ব্যাট করছে
export let AI_SKILL = 0.7; // কম্পিউটার ব্যাটসম্যানের দক্ষতা (০–১)

export function setMatchRules(balls: number, wickets: number, target = 0, userBatting = true) {
  MAX_MATCH_BALLS = balls;
  MAX_WICKETS = wickets;
  MATCH_TARGET = target;
  USER_BATTING = userBatting;
}

export function setAiSkill(skill: number) {
  AI_SKILL = Math.min(0.95, Math.max(0.3, skill));
}

// ===== ধাপ ৫: শটের ধরন ও বোলিং =====
export type ShotStyle = "ground" | "loft" | "defend";
export let SHOT_STYLE: ShotStyle = "ground";
export function setShotStyle(style: ShotStyle) {
  SHOT_STYLE = style;
}

export type BowlLine = -1 | 0 | 1; // অফ স্টাম্পের বাইরে · স্টাম্পে · লেগে
export type BowlLength = "short" | "good" | "yorker";
export type BowlPace = "fast" | "spin";
export interface BowlPlan {
  line: BowlLine;
  length: BowlLength;
  pace: BowlPace;
}

interface AiPlan {
  hitZ: number;
  dir: ShotDirection;
  style: ShotStyle;
}

function inningsOver(balls: number, wickets: number, score: number) {
  return (
    balls >= MAX_MATCH_BALLS ||
    wickets >= MAX_WICKETS ||
    (MATCH_TARGET > 0 && score >= MATCH_TARGET)
  );
}
export const FIELD_BOUNDARY = 25;

// ===== ধাপ ৬: ফিল্ডিং — ৯ জন ফিল্ডার, দৌড়, ক্যাচ ও বল থামানো =====
export interface FieldPosition {
  name: string;
  x: number;
  z: number;
}
export const FIELD_POSITIONS: FieldPosition[] = [
  { name: "মিড-অফ", x: -5.5, z: -14 },
  { name: "মিড-অন", x: 5.5, z: -14 },
  { name: "কভার", x: -12, z: -7 },
  { name: "মিড-উইকেট", x: 12, z: -7 },
  { name: "পয়েন্ট", x: -14, z: 0.5 },
  { name: "স্কয়ার লেগ", x: 14, z: 0.5 },
  { name: "লং-অফ", x: -11, z: -22 },
  { name: "লং-অন", x: 11, z: -22 },
  { name: "ডিপ মিড-উইকেট", x: 19, z: -13 },
];
export interface Fielder {
  x: number;
  z: number;
  run: number; // ০ = দাঁড়িয়ে, ১ = পুরো গতিতে দৌড়
  beaten?: boolean; // জোরে আসা বল হাত ফসকে বেরিয়ে গেছে
}
const FIELDER_SPEED = 5.6;
const CATCH_REACH = 1.25;
const PICKUP_REACH = 0.9;
const ROLL_FRICTION = 0.8; // আউটফিল্ডে বল কত তাড়াতাড়ি থামে

export function positionName(index: number) {
  return FIELD_POSITIONS[index]?.name ?? "মাঠ";
}

export function homeFielders(): Fielder[] {
  return FIELD_POSITIONS.map((p) => ({ x: p.x, z: p.z, run: 0 }));
}

// ===== ধাপ ৭: প্রতিটি বলের ঘটনা (ধারাভাষ্য ও স্কোরকার্ডের জন্য) =====
export type BallEventKind = "dot" | "runs" | "four" | "six" | "bowled" | "caught";
export interface BallEvent {
  runs: number;
  kind: BallEventKind;
  style: ShotStyle | null; // null = ব্যাটে লাগেনি
  fielder: number; // কোন ফিল্ডার জড়িত (FIELD_POSITIONS-এর সূচক), -1 = কেউ না
  dropped: boolean;
}

export type MatchPhase = "intro" | "bowl" | "delivery" | "flight" | "result" | "over";
export type ShotDirection = -1 | 0 | 1;

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  bounced: boolean;
  bounces: number;
  turn?: number;
}

export interface CricketGameState {
  phase: MatchPhase;
  score: number;
  wickets: number;
  balls: number;
  ball: BallState;
  flightTime: number;
  resultTime: number;
  shotDistance: number;
  swing: number;
  callout: string;
  calloutKind: "ready" | "run" | "wicket" | "boundary" | "over";
  revision: number;
  ai: AiPlan | null;
  lastRuns: number;
  fielders: Fielder[];
  catchTried: boolean;
  dropped: boolean;
  style: ShotStyle | null;
  involved: number;
  events: BallEvent[];
}

const BALL_RADIUS = 0.16;
const BATTER_LINE = 1.8;
const BAT_WINDOW_MIN = -0.75;
const BAT_WINDOW_MAX = 1.55;
const BOUNDARY_X_SCALE = 1.15;

export function createInitialGame(): CricketGameState {
  return {
    phase: "intro",
    score: 0,
    wickets: 0,
    balls: 0,
    ball: { x: 0, y: 1.5, z: -9.8, vx: 0, vy: 0, vz: 0, bounced: false, bounces: 0 },
    flightTime: 0,
    resultTime: 0,
    shotDistance: 0,
    swing: 0,
    callout: "মাঠে নামার জন্য প্রস্তুত?",
    calloutKind: "ready",
    revision: 0,
    ai: null,
    lastRuns: 0,
    fielders: homeFielders(),
    catchTried: false,
    dropped: false,
    style: null,
    involved: -1,
    events: [],
  };
}

export function startMatch(state: CricketGameState): CricketGameState {
  const reset: CricketGameState = {
    ...state,
    phase: "intro",
    score: 0,
    wickets: 0,
    balls: 0,
    flightTime: 0,
    resultTime: 0,
    shotDistance: 0,
    swing: 0,
    calloutKind: "ready",
    events: [],
  };
  return USER_BATTING ? launchDelivery(reset) : waitForBowler(reset);
}

function freshBall() {
  return {
    fielders: homeFielders(),
    catchTried: false,
    dropped: false,
    style: null,
    involved: -1,
  };
}

const HAND = { x: 0, y: 1.5, z: -9.8, vx: 0, vy: 0, vz: 0, bounced: false, bounces: 0 };

function waitForBowler(state: CricketGameState): CricketGameState {
  return {
    ...state,
    phase: "bowl",
    ball: { ...HAND },
    ...freshBall(),
    ai: null,
    flightTime: 0,
    resultTime: 0,
    shotDistance: 0,
    swing: 0,
    callout: "লাইন, লেংথ ও গতি বেছে বল করুন",
    calloutKind: "ready",
    revision: state.revision + 1,
  };
}

/** আপনার বাছাই করা বল ছুড়ে দেয়; কম্পিউটার ব্যাটসম্যান ঠিক করে কীভাবে খেলবে */
export function bowlDelivery(
  state: CricketGameState,
  plan: BowlPlan,
  rand: () => number = Math.random,
): CricketGameState {
  if (state.phase !== "bowl") return state;
  const vz = plan.pace === "fast" ? 10.2 : 7.4;
  const vy =
    { short: -0.9, good: 1.0, yorker: 2.3 }[plan.length] - (plan.pace === "spin" ? 0.1 : 0);
  const targetX = plan.line * 0.95;
  const travel = (1.8 + 9.8) / vz;
  const turn = plan.pace === "spin" ? (rand() < 0.5 ? -1 : 1) * 0.55 : 0;

  // ডেলিভারি কতটা কঠিন: স্টাম্পে ইয়র্কার সবচেয়ে কঠিন, শর্ট বল সবচেয়ে সহজ
  const missChance =
    { short: 0.06, good: 0.12, yorker: 0.17 }[plan.length] +
    (plan.line !== 0 ? 0.12 : 0) +
    (plan.pace === "spin" ? 0.02 : 0) +
    (0.7 - AI_SKILL) * 0.3;

  let ai: AiPlan | null = null;
  if (rand() >= missChance) {
    const spread = 0.6 + (1 - AI_SKILL) * 0.6;
    const defend = { short: 0.2, good: 0.4, yorker: 0.5 }[plan.length];
    const loft = { short: 0.4, good: 0.15, yorker: 0.08 }[plan.length];
    const r = rand();
    ai = {
      hitZ: 0.4 + (rand() - 0.5) * spread,
      dir: (rand() < 0.33 ? -1 : rand() < 0.5 ? 0 : 1) as ShotDirection,
      style: r < defend ? "defend" : r < defend + loft ? "loft" : "ground",
    };
  }

  return {
    ...state,
    phase: "delivery",
    ...freshBall(),
    ball: {
      x: targetX * 0.2,
      y: 1.5,
      z: -9.8,
      vx: (targetX * 0.8) / travel - turn * 0.5,
      vy,
      vz,
      bounced: false,
      bounces: 0,
      turn,
    },
    ai,
    flightTime: 0,
    resultTime: 0,
    shotDistance: 0,
    swing: 0,
    callout: plan.pace === "fast" ? "ফাস্ট বল!" : "স্পিন বল — ঘুরছে…",
    calloutKind: "ready",
    revision: state.revision + 1,
  };
}

function launchDelivery(state: CricketGameState): CricketGameState {
  const deliveryNumber = state.balls + 1;
  const lane = Math.sin(deliveryNumber * 2.15) * 0.38;
  const drift = Math.cos(deliveryNumber * 1.7) * 0.09;

  return {
    ...state,
    phase: "delivery",
    ...freshBall(),
    ball: {
      x: lane,
      y: 1.5,
      z: -9.8,
      vx: drift,
      vy: 1.1,
      vz: 8.7,
      bounced: false,
      bounces: 0,
    },
    flightTime: 0,
    resultTime: 0,
    shotDistance: 0,
    swing: 0,
    ai: null,
    callout: "বল আসছে — সময় দেখে শট মারুন!",
    calloutKind: "ready",
    revision: state.revision + 1,
  };
}

export function requestShot(
  state: CricketGameState,
  direction: ShotDirection = 0,
  style: ShotStyle = SHOT_STYLE,
): CricketGameState {
  if (state.phase !== "delivery") return state;

  const { ball } = state;
  const inReach =
    ball.z >= BAT_WINDOW_MIN &&
    ball.z <= BAT_WINDOW_MAX &&
    ball.y >= BALL_RADIUS &&
    ball.y <= 2.55 &&
    Math.abs(ball.x) <= 1.3;

  if (!inReach) return state;

  const timing = Math.max(0, 1 - Math.abs(ball.z - 0.4) / 1.15);
  const power = 0.55 + timing * 0.45;
  // ডিফেন্স: নিরাপদ, কম রান · গ্রাউন্ড: মাটিতে চার · লফট: উঁচু ছক্কা (পরে ক্যাচের ঝুঁকি)
  const lift =
    style === "loft" ? 4.2 + timing * 6.6 : style === "defend" ? 0.6 : 1.4 + timing * 2.4;
  const drive =
    style === "defend" ? 2.2 + power * 1.6 : style === "loft" ? 7 + power * 7.5 : 8 + power * 8.5;
  // শটের কোণ: আগে/পরে মারলে আর বলের লাইন অনুযায়ী দিক একটু বদলায়, তাই ফাঁক খুঁজে পাওয়া যায়
  const early = (ball.z - 0.4) / 1.15; // ঋণাত্মক = আগে, ধনাত্মক = দেরিতে
  const jitter = Math.sin(ball.x * 17.3 + state.balls * 2.1) * 0.16;
  const angle =
    style === "defend"
      ? direction * 0.25 + jitter
      : direction === 0
        ? ball.x * 0.5 + jitter
        : direction * (0.62 + early * 0.32 + jitter + (1 - timing) * 0.25);

  return {
    ...state,
    phase: "flight",
    ai: null,
    ball: {
      ...ball,
      vx: Math.sin(angle) * drive,
      vy: lift,
      vz: -Math.cos(angle) * drive,
      bounced: false,
      bounces: 0,
    },
    flightTime: 0,
    shotDistance: 0,
    swing: 1,
    style,
    callout:
      style === "defend"
        ? "ডিফেন্ড করলেন"
        : timing > 0.78
          ? "দারুণ টাইমিং! বল ছুটছে…"
          : "শট হয়েছে — বলের পিছু নিন!",
    calloutKind: "ready",
    revision: state.revision + 1,
  };
}

export function stepGame(state: CricketGameState, rawDelta: number): CricketGameState {
  const delta = Math.min(Math.max(rawDelta, 0), 0.05);
  if (delta === 0 || state.phase === "intro" || state.phase === "over" || state.phase === "bowl")
    return state;

  const swing = Math.max(0, state.swing - delta * 3.2);

  if (state.phase === "result") {
    const resultTime = state.resultTime + delta;
    const fielders = walkHome(state.fielders, delta);
    if (resultTime < 1.6) return { ...state, resultTime, swing, fielders };

    if (inningsOver(state.balls, state.wickets, state.score)) {
      return {
        ...state,
        phase: "over",
        resultTime,
        swing: 0,
        callout: "ইনিংস শেষ — আবার খেলবেন?",
        calloutKind: "over",
        revision: state.revision + 1,
      };
    }

    const ready = { ...state, resultTime, swing };
    return USER_BATTING ? launchDelivery(ready) : waitForBowler(ready);
  }

  // কম্পিউটার ব্যাটসম্যান ঠিক সময়ে শট খেলে
  if (state.phase === "delivery" && state.ai && state.ball.z >= state.ai.hitZ) {
    const shot = requestShot(state, state.ai.dir, state.ai.style);
    if (shot !== state) return shot;
    if (state.ball.z > BAT_WINDOW_MAX) state = { ...state, ai: null };
  }

  let { x, y, z, vx, vy, vz, bounced, bounces } = state.ball;
  vy -= 9.81 * delta;
  x += vx * delta;
  y += vy * delta;
  z += vz * delta;

  if (state.phase === "delivery") {
    if (y <= BALL_RADIUS && z < 1.1) {
      y = BALL_RADIUS;
      vy = Math.abs(vy) * (bounced ? 0.34 : 0.58);
      if (!bounced && state.ball.turn) vx += state.ball.turn;
      bounced = true;
      bounces += 1;
    }

    const ball = { ...state.ball, x, y, z, vx, vy, vz, bounced, bounces };
    if (z >= BATTER_LINE) return resolveDelivery(state, ball);
    return { ...state, ball, swing };
  }

  const shotDistance = Math.hypot(x, z - 0.4);
  if (y <= BALL_RADIUS && vz < 0) {
    y = BALL_RADIUS;
    if (Math.abs(vy) > 1.05 && bounces < 2) {
      vy = Math.abs(vy) * 0.38;
      vx *= 0.78;
      vz *= 0.78;
      bounces += 1;
      bounced = true;
    } else {
      vy = 0;
      vx *= Math.exp(-ROLL_FRICTION * delta);
      vz *= Math.exp(-ROLL_FRICTION * delta);
    }
  } else if (y <= BALL_RADIUS) {
    y = BALL_RADIUS;
    vy = 0;
    vx *= Math.exp(-ROLL_FRICTION * delta);
    vz *= Math.exp(-ROLL_FRICTION * delta);
  }

  const updatedBall = { ...state.ball, x, y, z, vx, vy, vz, bounced, bounces };
  const flightTime = state.flightTime + delta;
  const boundaryDistance = Math.hypot(x / BOUNDARY_X_SCALE, z);

  if (boundaryDistance >= FIELD_BOUNDARY) {
    const six = y > 1.4 && bounces === 0;
    return resolveShot(
      state,
      updatedBall,
      six ? 6 : 4,
      six ? "ছক্কা! গ্যালারির দিকে!" : "চার! বাউন্ডারি!",
      "boundary",
      six ? "six" : "four",
      nearestFielder(state.fielders, x, z),
    );
  }

  // ফিল্ডাররা বলের দিকে দৌড়ায়
  const fielders =
    flightTime < 0.45 ? state.fielders : moveFielders(state.fielders, updatedBall, delta);
  let { catchTried, dropped } = state;
  let callout = state.callout;
  let calloutKind = state.calloutKind;
  let revision = state.revision;

  // ক্যাচ: বল মাটিতে পড়ার আগে ফিল্ডারের নাগালে
  if (!catchTried && bounces === 0 && y > 0.45 && y < 2.5) {
    const catcher = fielderWithin(fielders, x, z, CATCH_REACH);
    if (catcher >= 0) {
      catchTried = true;
      const chance = { loft: 0.62, ground: 0.4, defend: 0.3 }[state.style ?? "ground"];
      if (pseudoRandom(state, x + z) < chance) {
        const hands = fielders[catcher] ?? { x, z };
        const held = { ...updatedBall, x: hands.x, z: hands.z, y: 1.3, vx: 0, vy: 0, vz: 0 };
        return resolveWicket(
          { ...state, fielders, involved: catcher },
          held,
          `ক্যাচ আউট! ${positionName(catcher)}-এ দারুণ ক্যাচ`,
          "caught",
        );
      }
      dropped = true;
      callout = `ক্যাচ ফসকে গেল ${positionName(catcher)}-এ!`;
      calloutKind = "run";
      revision += 1;
    }
  }

  // মাটিতে থাকা বল ফিল্ডার ধরে ফেললে দৌড় থামে
  const onGround = bounces > 0 || y <= BALL_RADIUS + 0.05;
  let picker = onGround && y < 1 ? fielderWithin(fielders, x, z, PICKUP_REACH) : -1;
  const pace = Math.hypot(vx, vz);
  if (picker >= 0 && pace > 7.5) {
    // জোরে আসা বল সবসময় থামানো যায় না
    const hold = 0.8 - (pace - 7.5) * 0.075;
    if (pseudoRandom(state, picker * 3.3 + flightTime) > hold) {
      fielders[picker] = { ...fielders[picker]!, beaten: true };
      if (!callout.includes("ফাঁক")) {
        callout = `${positionName(picker)}-এর পাশ দিয়ে ফাঁক গলে বল বেরিয়ে গেল!`;
        revision += 1;
      }
      picker = -1;
    }
  }
  if (picker >= 0 || flightTime >= 9) {
    const who = picker >= 0 ? picker : nearestFielder(fielders, x, z);
    const throwBack = flightTime + Math.hypot(x, z + 4) / 20 + 0.4;
    const runs = state.style === "defend" ? (throwBack >= 3.6 ? 1 : 0) : runsForTime(throwBack);
    const name = positionName(who);
    return resolveShot(
      { ...state, fielders, dropped },
      { ...updatedBall, vx: 0, vy: 0, vz: 0 },
      runs,
      runs === 0 ? `ডট বল — ${name} বল থামালেন` : `${runs} রান · ${name} থেকে বল ফিরছে`,
      "run",
      runs === 0 ? "dot" : "runs",
      who,
    );
  }

  return {
    ...state,
    ball: updatedBall,
    flightTime,
    shotDistance,
    swing,
    fielders,
    catchTried,
    dropped,
    callout,
    calloutKind,
    revision,
  };
}

/** বল ধরে স্টাম্পে ফেরাতে মোট কত সময় লাগল, সেই অনুযায়ী ব্যাটসম্যানরা কত রান দৌড়াল */
function runsForTime(seconds: number) {
  if (seconds < 2.4) return 0;
  if (seconds < 4.8) return 1;
  if (seconds < 7) return 2;
  return 3;
}

function pseudoRandom(state: CricketGameState, salt: number) {
  const seed =
    state.balls * 12.9898 + state.score * 78.233 + state.wickets * 37.719 + salt * 4.1414;
  const value = Math.sin(seed) * 43758.5453;
  return value - Math.floor(value);
}

function fielderWithin(fielders: Fielder[], x: number, z: number, reach: number) {
  let best = -1;
  let bestDistance = reach;
  fielders.forEach((f, index) => {
    if (f.beaten && reach !== Infinity) return;
    const d = Math.hypot(f.x - x, f.z - z);
    if (d <= bestDistance) {
      best = index;
      bestDistance = d;
    }
  });
  return best;
}

function nearestFielder(fielders: Fielder[], x: number, z: number) {
  return fielderWithin(fielders, x, z, Infinity);
}

/** t সেকেন্ড পর বল কোথায় থাকবে (মোটামুটি হিসাব) */
function predictBall(ball: BallState, t: number) {
  const g = 9.81;
  const airborne = ball.bounces === 0 && (ball.y > BALL_RADIUS + 0.02 || ball.vy > 0);
  if (airborne) {
    const a = 0.5 * g;
    const c = BALL_RADIUS - ball.y;
    const tLand = (ball.vy + Math.sqrt(ball.vy * ball.vy - 4 * a * c)) / (2 * a);
    if (t <= tLand) {
      return {
        x: ball.x + ball.vx * t,
        z: ball.z + ball.vz * t,
        y: ball.y + ball.vy * t - a * t * t,
      };
    }
    const lx = ball.x + ball.vx * tLand;
    const lz = ball.z + ball.vz * tLand;
    const roll = (1 - Math.exp(-ROLL_FRICTION * (t - tLand))) / ROLL_FRICTION;
    return { x: lx + ball.vx * 0.6 * roll, z: lz + ball.vz * 0.6 * roll, y: BALL_RADIUS };
  }
  const roll = (1 - Math.exp(-ROLL_FRICTION * t)) / ROLL_FRICTION;
  return { x: ball.x + ball.vx * roll, z: ball.z + ball.vz * roll, y: BALL_RADIUS };
}

/** ফিল্ডার সবচেয়ে আগে কোথায় গিয়ে বলের সামনে দাঁড়াতে পারবে */
function intercept(ball: BallState, f: Fielder) {
  let last = predictBall(ball, 0);
  for (let t = 0.1; t <= 6; t += 0.1) {
    const p = predictBall(ball, t);
    last = p;
    if (p.y > 2.3) continue;
    if (Math.hypot(p.x / BOUNDARY_X_SCALE, p.z) >= FIELD_BOUNDARY) break;
    if (Math.hypot(p.x - f.x, p.z - f.z) / FIELDER_SPEED <= t) return { ...p, t };
  }
  return { ...last, t: 6 + Math.hypot(last.x - f.x, last.z - f.z) / FIELDER_SPEED };
}

function moveFielders(fielders: Fielder[], ball: BallState, delta: number): Fielder[] {
  const plans = fielders.map((f) => intercept(ball, f));
  const order = plans.map((p, i) => [p.t, i] as const).sort((a, b) => a[0] - b[0]);
  const chaser = order[0]?.[1] ?? -1;
  const backup = order[1]?.[1] ?? -1;

  return fielders.map((f, index) => {
    const target = (index === chaser || index === backup ? plans[index] : undefined) ?? {
      x: ball.x,
      z: ball.z,
    };
    const speed = index === chaser ? FIELDER_SPEED : index === backup ? FIELDER_SPEED * 0.75 : 1.2;
    const dx = target.x - f.x;
    const dz = target.z - f.z;
    const distance = Math.hypot(dx, dz);
    const step = Math.min(distance, speed * delta);
    if (distance < 0.01) return { ...f, run: 0 };
    return {
      ...f,
      x: f.x + (dx / distance) * step,
      z: f.z + (dz / distance) * step,
      run: step / (FIELDER_SPEED * delta),
    };
  });
}

function walkHome(fielders: Fielder[], delta: number): Fielder[] {
  return fielders.map((f, index) => {
    const home = FIELD_POSITIONS[index] ?? f;
    const dx = home.x - f.x;
    const dz = home.z - f.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.05) return { ...f, run: 0 };
    const step = Math.min(distance, 3 * delta);
    return { x: f.x + (dx / distance) * step, z: f.z + (dz / distance) * step, run: 0.4 };
  });
}

function addEvent(state: CricketGameState, kind: BallEventKind, runs: number, fielder: number) {
  return [...state.events, { kind, runs, fielder, style: state.style, dropped: state.dropped }];
}

function resolveWicket(
  state: CricketGameState,
  ball: BallState,
  callout: string,
  kind: "bowled" | "caught",
): CricketGameState {
  const balls = state.balls + 1;
  const wickets = state.wickets + 1;
  const matchOver = inningsOver(balls, wickets, state.score);
  return {
    ...state,
    phase: matchOver ? "over" : "result",
    ball,
    balls,
    wickets,
    ai: null,
    lastRuns: 0,
    resultTime: 0,
    swing: 0,
    events: addEvent(state, kind, 0, kind === "caught" ? state.involved : -1),
    callout: matchOver ? `${callout} · ইনিংস শেষ` : callout,
    calloutKind: matchOver ? "over" : "wicket",
    revision: state.revision + 1,
  };
}

function resolveDelivery(state: CricketGameState, ball: BallState): CricketGameState {
  const bowled = Math.abs(ball.x) < 0.73 && ball.y < 1.85;
  if (bowled) return resolveWicket(state, ball, "বোল্ড! উইকেট পড়েছে", "bowled");
  return {
    ...state,
    phase: "result",
    ball,
    balls: state.balls + 1,
    ai: null,
    lastRuns: 0,
    resultTime: 0,
    swing: 0,
    events: addEvent({ ...state, style: null }, "dot", 0, -1),
    callout: "ডট বল — পরের বলের জন্য তৈরি থাকুন",
    calloutKind: "run",
    revision: state.revision + 1,
  };
}

function resolveShot(
  state: CricketGameState,
  ball: BallState,
  runs: number,
  callout: string,
  calloutKind: "run" | "boundary",
  kind: BallEventKind,
  fielder: number,
): CricketGameState {
  const balls = state.balls + 1;
  const wickets = state.wickets;
  const score = state.score + runs;
  const matchOver = inningsOver(balls, wickets, score);

  return {
    ...state,
    phase: matchOver ? "over" : "result",
    score,
    balls,
    ball,
    ai: null,
    lastRuns: runs,
    resultTime: 0,
    swing: 0,
    events: addEvent(state, kind, runs, fielder),
    callout: matchOver ? `${callout} · ইনিংস শেষ` : callout,
    calloutKind: matchOver ? "over" : calloutKind,
    revision: state.revision + 1,
  };
}
