import { describe, expect, it } from "vitest";

import {
  createInitialGame,
  requestShot,
  startMatch,
  stepGame,
  type CricketGameState,
} from "./cricket";
import { shotDirectionFromKeyCode } from "./controls";

describe("cricket match rules", () => {
  it("maps desktop shot keys to the same directions as the on-screen buttons", () => {
    expect(shotDirectionFromKeyCode("ArrowLeft")).toBe(-1);
    expect(shotDirectionFromKeyCode("KeyA")).toBe(-1);
    expect(shotDirectionFromKeyCode("Space")).toBe(0);
    expect(shotDirectionFromKeyCode("ArrowRight")).toBe(1);
    expect(shotDirectionFromKeyCode("KeyD")).toBe(1);
    expect(shotDirectionFromKeyCode("Enter")).toBeNull();
  });

  it("sends a delivery toward the batter and bounces on the pitch", () => {
    let game = startMatch(createInitialGame());
    expect(game.phase).toBe("delivery");
    expect(game.ball.vz).toBeGreaterThan(0);

    for (let frame = 0; frame < 38; frame += 1) game = stepGame(game, 0.03);

    expect(game.ball.bounced).toBe(true);
    expect(game.phase).toBe("delivery");
  });

  it("only connects when the delivery is within the batter's reach", () => {
    const game = startMatch(createInitialGame());
    const earlyShot = requestShot(game, 0);

    expect(earlyShot).toBe(game);
  });

  it("turns a well-timed swing into a shot toward the outfield", () => {
    const delivery = startMatch(createInitialGame());
    const hittable: CricketGameState = {
      ...delivery,
      ball: { ...delivery.ball, x: 0.25, y: 1.05, z: 0.4 },
    };
    const shot = requestShot(hittable, 1);

    expect(shot.phase).toBe("flight");
    expect(shot.ball.vz).toBeLessThan(0);
    expect(shot.ball.vx).toBeGreaterThan(0);
    expect(shot.swing).toBe(1);
  });

  it("awards four runs when a low ball crosses the boundary", () => {
    const flight: CricketGameState = {
      ...startMatch(createInitialGame()),
      phase: "flight",
      ball: { x: 0, y: 0.7, z: -24.9, vx: 0, vy: 0, vz: -12, bounced: true, bounces: 1 },
      flightTime: 1,
    };
    const result = stepGame(flight, 0.02);

    expect(result.phase).toBe("result");
    expect(result.score).toBe(4);
    expect(result.balls).toBe(1);
  });
});