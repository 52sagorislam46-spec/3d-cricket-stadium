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
  };
  return USER_BATTING ? launchDelivery(reset) : waitForBowler(reset);
}

const HAND = { x: 0, y: 1.5, z: -9.8, vx: 0, vy: 0, vz: 0, bounced: false, bounces: 0 };

function waitForBowler(state: CricketGameState): CricketGameState {
  return {
    ...state,
    phase: "bowl",
    ball: { ...HAND },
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
  const side = style === "defend" ? 0.9 : 3.4 + power * 3.2;

  return {
    ...state,
    phase: "flight",
    ai: null,
    ball: {
      ...ball,
      vx: direction * side - ball.x * 1.2,
      vy: lift,
      vz: -drive,
      bounced: false,
      bounces: 0,
    },
    flightTime: 0,
    shotDistance: 0,
    swing: 1,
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
    if (resultTime < 1.18) return { ...state, resultTime, swing };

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
      vx *= Math.exp(-1.6 * delta);
      vz *= Math.exp(-1.6 * delta);
    }
  } else if (y <= BALL_RADIUS) {
    y = BALL_RADIUS;
    vy = 0;
    vx *= Math.exp(-1.6 * delta);
    vz *= Math.exp(-1.6 * delta);
  }

  const updatedBall = { ...state.ball, x, y, z, vx, vy, vz, bounced, bounces };
  const flightTime = state.flightTime + delta;
  const boundaryDistance = Math.hypot(x / BOUNDARY_X_SCALE, z);

  if (boundaryDistance >= FIELD_BOUNDARY) {
    const runs = y > 1.4 ? 6 : 4;
    return resolveShot(
      state,
      updatedBall,
      runs,
      runs === 6 ? "সিক্স! গ্যালারির দিকে!" : "চার! বাউন্ডারি!",
      "boundary",
    );
  }

  const rollingSpeed = Math.hypot(vx, vz);
  if (flightTime >= 4.3 || (y <= BALL_RADIUS + 0.015 && rollingSpeed < 0.85)) {
    const runs = Math.min(3, Math.floor(shotDistance / 7.5));
    const callout = runs === 0 ? "ডট বল" : `${runs} রান`;
    return resolveShot(state, updatedBall, runs, callout, "run");
  }

  return { ...state, ball: updatedBall, flightTime, shotDistance, swing };
}

function resolveDelivery(state: CricketGameState, ball: BallState): CricketGameState {
  const bowled = Math.abs(ball.x) < 0.73 && ball.y < 1.85;
  const wickets = state.wickets + (bowled ? 1 : 0);
  return {
    ...state,
    phase: "result",
    ball,
    balls: state.balls + 1,
    wickets,
    ai: null,
    lastRuns: 0,
    resultTime: 0,
    swing: 0,
    callout: bowled ? "বোল্ড! উইকেট পড়েছে" : "ডট বল — পরের বলের জন্য তৈরি থাকুন",
    calloutKind: bowled ? "wicket" : "run",
    revision: state.revision + 1,
  };
}

function resolveShot(
  state: CricketGameState,
  ball: BallState,
  runs: number,
  callout: string,
  calloutKind: "run" | "boundary",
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
    callout: matchOver ? `${callout} · ইনিংস শেষ` : callout,
    calloutKind: matchOver ? "over" : calloutKind,
    revision: state.revision + 1,
  };
}
