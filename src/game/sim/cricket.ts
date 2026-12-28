export let MAX_MATCH_BALLS = 12;
export let MAX_WICKETS = 10;

export function setMatchRules(balls: number, wickets: number) {
  MAX_MATCH_BALLS = balls;
  MAX_WICKETS = wickets;
}
export const FIELD_BOUNDARY = 25;

export type MatchPhase = "intro" | "delivery" | "flight" | "result" | "over";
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
  };
}

export function startMatch(state: CricketGameState): CricketGameState {
  return launchDelivery({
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
  });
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
    callout: "বল আসছে — সময় দেখে শট মারুন!",
    calloutKind: "ready",
    revision: state.revision + 1,
  };
}

export function requestShot(
  state: CricketGameState,
  direction: ShotDirection = 0,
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

  return {
    ...state,
    phase: "flight",
    ball: {
      ...ball,
      vx: direction * (3.4 + power * 3.2) - ball.x * 1.2,
      vy: 3.1 + timing * 6.4,
      vz: -(7 + power * 7.5),
      bounced: false,
      bounces: 0,
    },
    flightTime: 0,
    shotDistance: 0,
    swing: 1,
    callout: timing > 0.78 ? "দারুণ টাইমিং! বল ছুটছে…" : "শট হয়েছে — বলের পিছু নিন!",
    calloutKind: "ready",
    revision: state.revision + 1,
  };
}

export function stepGame(state: CricketGameState, rawDelta: number): CricketGameState {
  const delta = Math.min(Math.max(rawDelta, 0), 0.05);
  if (delta === 0 || state.phase === "intro" || state.phase === "over") return state;

  const swing = Math.max(0, state.swing - delta * 3.2);

  if (state.phase === "result") {
    const resultTime = state.resultTime + delta;
    if (resultTime < 1.18) return { ...state, resultTime, swing };

        if (state.balls >= MAX_MATCH_BALLS || state.wickets >= MAX_WICKETS) {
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

    return launchDelivery({ ...state, resultTime, swing });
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
    return resolveShot(state, updatedBall, runs, runs === 6 ? "সিক্স! গ্যালারির দিকে!" : "চার! বাউন্ডারি!", "boundary");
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
    const matchOver = balls >= MAX_MATCH_BALLS || wickets >= MAX_WICKETS;

  return {
    ...state,
    phase: matchOver ? "over" : "result",
    score: state.score + runs,
    balls,
    ball,
    resultTime: 0,
    swing: 0,
    callout: matchOver ? `${callout} · ইনিংস শেষ` : callout,
    calloutKind: matchOver ? "over" : calloutKind,
    revision: state.revision + 1,
  };
}
