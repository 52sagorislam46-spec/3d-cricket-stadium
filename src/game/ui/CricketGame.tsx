import { memo, useCallback, useEffect, useRef, useState } from "react";

import { CricketScene } from "../scene/CricketScene";
import {
  MAX_MATCH_BALLS,
  createInitialGame,
  requestShot,
  startMatch,
  stepGame,
  type CricketGameState,
  type MatchPhase,
  type ShotDirection,
} from "../sim/cricket";
import { shotDirectionFromKeyCode } from "../sim/controls";

const StableCricketScene = memo(CricketScene);

interface CricketDebugApi {
  state: () => CricketGameState;
  start: () => void;
  shot: (direction: ShotDirection) => void;
  sim: (seconds: number) => CricketGameState;
}

declare global {
  interface Window {
    __cricket?: CricketDebugApi;
  }
}

const SHOT_BUTTONS: Array<{
  direction: ShotDirection;
  label: string;
  symbol: string;
  style: string;
}> = [
  { direction: -1, label: "বামে", symbol: "←", style: "cricket-shot--side" },
  { direction: 0, label: "সোজা", symbol: "↑", style: "cricket-shot--middle" },
  { direction: 1, label: "ডানে", symbol: "→", style: "cricket-shot--side" },
];

function formatOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function phaseLabel(phase: MatchPhase): string {
  switch (phase) {
    case "intro":
      return "প্রস্তুত";
    case "delivery":
      return "বল আসছে";
    case "flight":
      return "শট চলছে";
    case "result":
      return "পরের বলের অপেক্ষা";
    case "over":
      return "ইনিংস শেষ";
  }
}

export function CricketGame({
  teamName = "আপনার ইনিংস",
  lineup = [],
}: { teamName?: string; lineup?: string[] } = {}) {

  const gameRef = useRef<CricketGameState>(createInitialGame());
  const actionRef = useRef<ShotDirection | null>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const [snapshot, setSnapshot] = useState<CricketGameState>(() => gameRef.current);
  const phaseRef = useRef(snapshot.phase);
  phaseRef.current = snapshot.phase;

  const startGame = useCallback(() => {
    const next = startMatch(createInitialGame());
    gameRef.current = next;
    actionRef.current = null;
    setSnapshot(next);
  }, []);

  const onSnapshot = useCallback((next: CricketGameState) => {
    setSnapshot(next);
  }, []);

  const handleShot = useCallback((direction: ShotDirection) => {
    if (gameRef.current.phase === "delivery") actionRef.current = direction;
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const direction = shotDirectionFromKeyCode(event.code);
      if (direction === null || event.repeat) return;

      const target = event.target;
      if (
                target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("button, input, textarea, select"))
      ) {
        return;
      }

      event.preventDefault();
      if (phaseRef.current === "delivery") actionRef.current = direction;
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;

    const debugApi: CricketDebugApi = {
      state: () => ({ ...gameRef.current, ball: { ...gameRef.current.ball } }),
      start: startGame,
      shot: handleShot,
      sim: (seconds) => {
        let next = gameRef.current;
        let remaining = Number.isFinite(seconds) ? Math.min(Math.max(seconds, 0), 120) : 0;

        while (remaining > 0) {
          const delta = Math.min(remaining, 1 / 60);
          next = stepGame(next, delta);
          const action = actionRef.current;
          if (action !== null) {
            next = requestShot(next, action);
            actionRef.current = null;
          }
          remaining -= delta;
        }

        gameRef.current = next;
        setSnapshot({ ...next, ball: { ...next.ball } });
        return { ...next, ball: { ...next.ball } };
      },
    };

    window.__cricket = debugApi;
    return () => {
      delete window.__cricket;
    };
  }, [handleShot, startGame]);

  const ballsRemaining = Math.max(0, MAX_MATCH_BALLS - snapshot.balls);
  const progress = Math.min(100, (snapshot.balls / MAX_MATCH_BALLS) * 100);

  return (
    <div className="cricket-app">
      <div className="cricket-container">
        <header className="cricket-header">
          <div className="cricket-brand">
            <span className="cricket-brand__name">মাঠের লড়াই</span>
            <span className="cricket-brand__tag">3D ক্রিকেট · ব্রাউজার গেম</span>
          </div>
          <div className="cricket-header__status" aria-live="polite">
            <span className="cricket-live-dot" />
            {phaseLabel(snapshot.phase)}
          </div>
        </header>

        <main>
          <section className="cricket-intro" aria-labelledby="game-title">
            <div>
              <p className="cricket-eyebrow">ব্যাট হাতে নেমে পড়ুন</p>
              <h1 id="game-title">সময় বুঝে শট মারুন।</h1>
            </div>
            <p className="cricket-intro__copy">
                            {Math.floor(MAX_MATCH_BALLS / 6)} ওভারের ইনিংস · বল বাউন্স করলে বাটন বা কিবোর্ড চাপুন
            </p>
          </section>

          <section
            className="cricket-stage"
            ref={arenaRef}
            data-game-phase={snapshot.phase}
            aria-label="3D ক্রিকেট মাঠ"
          >
            <div className="cricket-scene-host">
              <StableCricketScene
                gameRef={gameRef}
                actionRef={actionRef}
                onSnapshot={onSnapshot}
                arenaRef={arenaRef}
              />
            </div>

            <div className="cricket-score-card" aria-label="বর্তমান স্কোর">
              <div className="cricket-score-card__topline">
                                <span>{teamName}</span>
                <span className="cricket-score-card__innings">১ / ১</span>
              </div>
              <div className="cricket-score-card__score">
                <strong>{snapshot.score}/{snapshot.wickets}</strong>
                <span>রান / উইকেট</span>
              </div>
                            {lineup.length > 0 && (
                <div className="cricket-score-card__bottomline">
                  <span>🏏 {lineup[Math.min(snapshot.wickets, lineup.length - 1)]}</span>
                </div>
              )}
              <div className="cricket-score-card__bottomline">
                <span>ওভার {formatOvers(snapshot.balls)}</span>
                <span>{snapshot.balls}/{MAX_MATCH_BALLS} বল</span>
              </div>
              <div
                className="cricket-progress"
                role="progressbar"
                aria-label="ইনিংসের অগ্রগতি"
                aria-valuemin={0}
                aria-valuemax={MAX_MATCH_BALLS}
                aria-valuenow={snapshot.balls}
              >
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div className={`cricket-callout cricket-callout--${snapshot.calloutKind}`} role="status" aria-live="polite">
              <span className="cricket-callout__dot" />
              {snapshot.callout}
            </div>

            {snapshot.phase === "intro" ? (
              <div className="cricket-start-screen">
                <p className="cricket-start-screen__eyebrow">আপনার মাঠ, আপনার ইনিংস</p>
                <h2>খেলা শুরু করবেন?</h2>
                <p>বল পিচে পড়ে ব্যাটসম্যানের কাছে এলে সঠিক সময়ে শট নিন।</p>
                <button className="cricket-primary-button" type="button" onClick={startGame}>
                  ইনিংস শুরু করুন <span aria-hidden="true">↗</span>
                </button>
              </div>
            ) : null}

            {snapshot.phase === "over" ? (
              <div className="cricket-start-screen cricket-result-screen">
                <p className="cricket-start-screen__eyebrow">ইনিংস সম্পূর্ণ</p>
                <h2>{snapshot.score} রান</h2>
                <p>{snapshot.balls} বলে {snapshot.wickets} উইকেট—আরেকটি ইনিংস খেলবেন?</p>
                <button className="cricket-primary-button" type="button" onClick={startGame}>
                  আবার খেলুন <span aria-hidden="true">↻</span>
                </button>
              </div>
            ) : null}

            <div className="cricket-shot-controls" aria-label="শটের দিক বেছে নিন">
              {SHOT_BUTTONS.map((button) => (
                <button
                  className={`cricket-shot ${button.style}`}
                  key={button.label}
                  type="button"
                  aria-label={`${button.label} শট`}
                  disabled={snapshot.phase !== "delivery"}
                  onClick={() => handleShot(button.direction)}
                >
                  <span className="cricket-shot__arrow" aria-hidden="true">{button.symbol}</span>
                  <span className="cricket-shot__label">{button.label}</span>
                </button>
              ))}
            </div>
          </section>

          <div className="cricket-hints" aria-label="কিবোর্ড কন্ট্রোল">
            <span className="cricket-hints__label">কিবোর্ড</span>
            <span><kbd>←</kbd> / <kbd>A</kbd> বামে</span>
            <span><kbd>Space</kbd> সোজা</span>
            <span><kbd>→</kbd> / <kbd>D</kbd> ডানে</span>
            <span className="cricket-hints__touch">মোবাইলে নিচের শট বাটন চাপুন</span>
          </div>

          <section className="cricket-how" aria-labelledby="how-title">
            <div className="cricket-how__heading">
              <p className="cricket-eyebrow">খেলার ভেতরের কৌশল</p>
              <h2 id="how-title">3D ক্রিকেট কীভাবে চলে?</h2>
            </div>
            <div className="cricket-how__grid">
              <article className="cricket-how-card">
                <span className="cricket-how-card__number">০১</span>
                <h3>মাঠের 3D দৃশ্য</h3>
                <p>Three.js মাঠ, পিচ, গ্যালারি ও খেলোয়াড়কে 3D-তে আঁকে। ক্যামেরাও বলের উড়ান অনুসরণ করে।</p>
              </article>
              <article className="cricket-how-card">
                <span className="cricket-how-card__number">০২</span>
                <h3>প্রতি মুহূর্তে বলের হিসাব</h3>
                <p>বল কত দ্রুত ও কোন দিকে যাচ্ছে, তার সঙ্গে মাধ্যাকর্ষণ মিলে বাউন্স ও গড়ানোর পথ ঠিক করে।</p>
              </article>
              <article className="cricket-how-card">
                <span className="cricket-how-card__number">০৩</span>
                <h3>আপনার শট, আপনার রান</h3>
                <p>বল ব্যাটের নাগালে এলে শট নিন। সময় ও দিক মিললে রান, বাউন্ডারি বা ছয় পাওয়া যায়।</p>
              </article>
            </div>
          </section>
        </main>

        <footer className="cricket-footer">মাঠে দেখা হবে।</footer>
      </div>
    </div>
  );
}
