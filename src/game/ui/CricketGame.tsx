import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CricketScene } from "../scene/CricketScene";
import {
  MATCH_TARGET,
  MAX_MATCH_BALLS,
  bowlDelivery,
  createInitialGame,
  requestShot,
  setShotStyle,
  startMatch,
  stepGame,
  type BowlLength,
  type BowlLine,
  type BowlPace,
  type BowlPlan,
  type CricketGameState,
  type MatchPhase,
  type ShotDirection,
  type ShotStyle,
} from "../sim/cricket";
import { shotDirectionFromKeyCode } from "../sim/controls";
import { buildScorecard, economy, oversOf, strikeRate, type Scorecard } from "../sim/commentary";

const StableCricketScene = memo(CricketScene);

interface CricketDebugApi {
  state: () => CricketGameState;
  start: () => void;
  shot: (direction: ShotDirection) => void;
  bowl: (plan: BowlPlan) => void;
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

// ===== ধাপ ৫: ব্যাটিং ও বোলিং কন্ট্রোল =====
const SHOT_STYLES: Array<{ id: ShotStyle; label: string }> = [
  { id: "defend", label: "🛡️ ডিফেন্স" },
  { id: "ground", label: "🏏 গ্রাউন্ড" },
  { id: "loft", label: "🚀 লফট" },
];
const LINES: Array<{ id: BowlLine; label: string }> = [
  { id: -1, label: "অফ" },
  { id: 0, label: "স্টাম্প" },
  { id: 1, label: "লেগ" },
];
const LENGTHS: Array<{ id: BowlLength; label: string }> = [
  { id: "short", label: "শর্ট" },
  { id: "good", label: "গুড" },
  { id: "yorker", label: "ইয়র্কার" },
];
const PACES: Array<{ id: BowlPace; label: string }> = [
  { id: "fast", label: "ফাস্ট" },
  { id: "spin", label: "স্পিন" },
];

export interface InningsSummary {
  score: number;
  wickets: number;
  balls: number;
  card: Scorecard;
}

function formatOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function phaseLabel(phase: MatchPhase): string {
  switch (phase) {
    case "intro":
      return "প্রস্তুত";
    case "bowl":
      return "আপনার বল";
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
  bowlers = [],
  fielders = [],
  userBatting = true,
  inningsNo = 1,
  note = "",
  onInningsEnd,
}: {
  teamName?: string;
  lineup?: string[];
  bowlers?: string[];
  fielders?: string[];
  userBatting?: boolean;
  inningsNo?: 1 | 2;
  note?: string;
  onInningsEnd?: (summary: InningsSummary) => void;
} = {}) {
  const [shotStyle, setStyleState] = useState<ShotStyle>("ground");
  const [plan, setPlan] = useState<BowlPlan>({ line: 0, length: "good", pace: "fast" });
  const [voiceOn, setVoiceOn] = useState(false);
  const [showCard, setShowCard] = useState(false);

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

  const handleBowl = useCallback((choice: BowlPlan) => {
    const next = bowlDelivery(gameRef.current, choice);
    gameRef.current = next;
    setSnapshot(next);
  }, []);

  const chooseStyle = (style: ShotStyle) => {
    setShotStyle(style);
    setStyleState(style);
  };

  useEffect(() => {
    setShotStyle("ground");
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
      bowl: handleBowl,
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
  }, [handleBowl, handleShot, startGame]);

  const ballsRemaining = Math.max(0, MAX_MATCH_BALLS - snapshot.balls);
  const progress = Math.min(100, (snapshot.balls / MAX_MATCH_BALLS) * 100);
  const card = useMemo(
    () => buildScorecard(snapshot.events, lineup, bowlers, fielders),
    [snapshot.events, lineup, bowlers, fielders],
  );
  const striker = card.batters[card.striker];
  const partner = card.batters[card.nonStriker];
  const bowlerName =
    bowlers.length > 0
      ? bowlers[
          Math.floor(
            (snapshot.phase === "over" && snapshot.balls > 0
              ? snapshot.balls - 1
              : snapshot.balls) / 6,
          ) % bowlers.length
        ]
      : "";
  const bowlerLine = card.bowlers.find((b) => b.name === bowlerName);
  const latest = card.lines.slice(-4).reverse();

  // ধারাভাষ্য শোনা (ফোনে বাংলা ভয়েস থাকলে বাংলায় পড়বে)
  const spoken = useRef(0);
  useEffect(() => {
    const total = card.lines.length;
    if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) {
      spoken.current = total;
      return;
    }
    const fresh = card.lines.slice(spoken.current);
    spoken.current = total;
    for (const line of fresh) {
      const say = new SpeechSynthesisUtterance(line.text);
      say.lang = "bn-BD";
      say.rate = 1.05;
      window.speechSynthesis.speak(say);
    }
  }, [card.lines, voiceOn]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  const needed = Math.max(0, MATCH_TARGET - snapshot.score);

  return (
    <div className="cricket-app">
      <style>{CONTROL_CSS}</style>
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
              <p className="cricket-eyebrow">
                {userBatting ? "ব্যাট হাতে নেমে পড়ুন" : "বল হাতে নেমে পড়ুন"}
              </p>
              <h1 id="game-title">{userBatting ? "সময় বুঝে শট মারুন।" : "উইকেট তুলে নিন।"}</h1>
            </div>
            <p className="cricket-intro__copy">
              {Math.floor(MAX_MATCH_BALLS / 6)} ওভারের ইনিংস ·{" "}
              {userBatting
                ? "বল বাউন্স করলে বাটন বা কিবোর্ড চাপুন"
                : "লাইন, লেংথ ও গতি বেছে বল করুন"}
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
                <span className="cricket-score-card__innings">
                  {inningsNo === 1 ? "১ম" : "২য়"} ইনিংস
                </span>
              </div>
              <div className="cricket-score-card__score">
                <strong>
                  {snapshot.score}/{snapshot.wickets}
                </strong>
                <span>রান / উইকেট</span>
              </div>
              {striker && snapshot.phase !== "intro" && (
                <div className="cricket-score-card__bottomline cg-batters">
                  <span>
                    🏏 {striker.name}* {striker.runs}({striker.balls})
                  </span>
                  {partner && partner !== striker && (
                    <span>
                      {partner.name} {partner.runs}({partner.balls})
                    </span>
                  )}
                </div>
              )}
              {bowlerName && snapshot.phase !== "intro" && (
                <div className="cricket-score-card__bottomline">
                  <span>
                    ⚾ {bowlerName}{" "}
                    {bowlerLine ? `${bowlerLine.wickets}-${bowlerLine.runs}` : "0-0"}
                  </span>
                </div>
              )}
              {MATCH_TARGET > 0 && (
                <div className="cricket-score-card__bottomline cg-target">
                  <span>
                    লক্ষ্য {MATCH_TARGET} · দরকার {needed} রান {ballsRemaining} বলে
                  </span>
                </div>
              )}
              <div className="cricket-score-card__bottomline">
                <span>ওভার {formatOvers(snapshot.balls)}</span>
                <span>
                  {snapshot.balls}/{MAX_MATCH_BALLS} বল
                </span>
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

            <div
              className={`cricket-callout cricket-callout--${snapshot.calloutKind}`}
              role="status"
              aria-live="polite"
            >
              <span className="cricket-callout__dot" />
              {snapshot.callout}
            </div>

            {snapshot.phase === "intro" ? (
              <div className="cricket-start-screen">
                <p className="cricket-start-screen__eyebrow">
                  {inningsNo === 1 ? "প্রথম ইনিংস" : "দ্বিতীয় ইনিংস"} · {teamName} ব্যাট করছে
                </p>
                <h2>{userBatting ? "ব্যাট হাতে নামুন" : "বল হাতে নামুন"}</h2>
                {note && <p>{note}</p>}
                <p>
                  {userBatting
                    ? "শটের ধরন বেছে নিন, তারপর বল কাছে এলে সঠিক সময়ে দিক চাপুন।"
                    : "লাইন, লেংথ ও গতি বেছে বল করুন। স্টাম্পে ইয়র্কারে উইকেটের সুযোগ বেশি, শর্ট বলে রান বেশি।"}
                </p>
                <button className="cricket-primary-button" type="button" onClick={startGame}>
                  ইনিংস শুরু করুন <span aria-hidden="true">↗</span>
                </button>
              </div>
            ) : null}

            {snapshot.phase === "over" ? (
              <div className="cricket-start-screen cricket-result-screen">
                <p className="cricket-start-screen__eyebrow">ইনিংস সম্পূর্ণ · {teamName}</p>
                <h2>
                  {snapshot.score}/{snapshot.wickets}
                </h2>
                <button type="button" className="cg-link" onClick={() => setShowCard(true)}>
                  📋 পুরো স্কোরকার্ড দেখুন
                </button>
                <p>
                  {formatOvers(snapshot.balls)} ওভার
                  {inningsNo === 1 && onInningsEnd
                    ? ` · জিততে লাগবে ${snapshot.score + 1} রান`
                    : ""}
                </p>
                {onInningsEnd ? (
                  <button
                    className="cricket-primary-button"
                    type="button"
                    onClick={() =>
                      onInningsEnd({
                        score: snapshot.score,
                        wickets: snapshot.wickets,
                        balls: snapshot.balls,
                        card,
                      })
                    }
                  >
                    {inningsNo === 1 ? "দ্বিতীয় ইনিংস" : "ফলাফল দেখুন"}{" "}
                    <span aria-hidden="true">→</span>
                  </button>
                ) : (
                  <button className="cricket-primary-button" type="button" onClick={startGame}>
                    আবার খেলুন <span aria-hidden="true">↻</span>
                  </button>
                )}
              </div>
            ) : null}

            {userBatting ? (
              <div className="cg-panel">
                <div className="cg-chips" aria-label="শটের ধরন">
                  {SHOT_STYLES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`cg-chip${shotStyle === item.id ? " is-on" : ""}`}
                      onClick={() => chooseStyle(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="cricket-shot-controls cg-shots" aria-label="শটের দিক বেছে নিন">
                  {SHOT_BUTTONS.map((button) => (
                    <button
                      className={`cricket-shot ${button.style}`}
                      key={button.label}
                      type="button"
                      aria-label={`${button.label} শট`}
                      disabled={snapshot.phase !== "delivery"}
                      onClick={() => handleShot(button.direction)}
                    >
                      <span className="cricket-shot__arrow" aria-hidden="true">
                        {button.symbol}
                      </span>
                      <span className="cricket-shot__label">{button.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : snapshot.phase === "bowl" ? (
              <div className="cg-panel cg-bowl" aria-label="বোলিং">
                <div className="cg-chips">
                  <span className="cg-label">লাইন</span>
                  {LINES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`cg-chip${plan.line === item.id ? " is-on" : ""}`}
                      onClick={() => setPlan({ ...plan, line: item.id })}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="cg-chips">
                  <span className="cg-label">লেংথ</span>
                  {LENGTHS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`cg-chip${plan.length === item.id ? " is-on" : ""}`}
                      onClick={() => setPlan({ ...plan, length: item.id })}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="cg-chips">
                  <span className="cg-label">গতি</span>
                  {PACES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`cg-chip${plan.pace === item.id ? " is-on" : ""}`}
                      onClick={() => setPlan({ ...plan, pace: item.id })}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="cricket-primary-button cg-bowl-btn"
                  onClick={() => handleBowl(plan)}
                >
                  বল করুন ⚾
                </button>
              </div>
            ) : null}
          </section>

          {/* ===== ধাপ ৭: ধারাভাষ্য ===== */}
          <section className="cg-comm" aria-label="ধারাভাষ্য">
            <div className="cg-comm__head">
              <strong>🎙️ ধারাভাষ্য</strong>
              <div className="cg-comm__tools">
                <button
                  type="button"
                  className={`cg-chip${voiceOn ? " is-on" : ""}`}
                  aria-pressed={voiceOn}
                  onClick={() => setVoiceOn((on) => !on)}
                >
                  {voiceOn ? "🔊 শুনছি" : "🔇 শুনুন"}
                </button>
                <button type="button" className="cg-chip" onClick={() => setShowCard(true)}>
                  📋 স্কোরকার্ড
                </button>
              </div>
            </div>
            {latest.length === 0 ? (
              <p className="cg-comm__empty">প্রথম বলের অপেক্ষা… ধারাভাষ্য এখানে দেখাবে।</p>
            ) : (
              <ol className="cg-comm__list" aria-live="polite">
                {latest.map((line, index) => (
                  <li
                    key={`${card.lines.length - index}`}
                    className={`cg-comm__item is-${line.kind}`}
                  >
                    <span className="cg-comm__over">{line.over}</span>
                    <span>{line.text}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {showCard && (
            <div
              className="cg-modal"
              role="dialog"
              aria-modal="true"
              aria-label="স্কোরকার্ড"
              onClick={() => setShowCard(false)}
            >
              <div className="cg-modal__box" onClick={(event) => event.stopPropagation()}>
                <div className="cg-comm__head">
                  <strong>
                    {teamName} · {snapshot.score}/{snapshot.wickets} ({oversOf(snapshot.balls)})
                  </strong>
                  <button type="button" className="cg-chip" onClick={() => setShowCard(false)}>
                    ✕ বন্ধ
                  </button>
                </div>
                <ScorecardTables card={card} />
              </div>
            </div>
          )}

          <div className="cricket-hints" aria-label="কিবোর্ড কন্ট্রোল">
            <span className="cricket-hints__label">কিবোর্ড</span>
            <span>
              <kbd>←</kbd> / <kbd>A</kbd> বামে
            </span>
            <span>
              <kbd>Space</kbd> সোজা
            </span>
            <span>
              <kbd>→</kbd> / <kbd>D</kbd> ডানে
            </span>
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
                <p>
                  Three.js মাঠ, পিচ, গ্যালারি ও খেলোয়াড়কে 3D-তে আঁকে। ক্যামেরাও বলের উড়ান অনুসরণ
                  করে।
                </p>
              </article>
              <article className="cricket-how-card">
                <span className="cricket-how-card__number">০২</span>
                <h3>প্রতি মুহূর্তে বলের হিসাব</h3>
                <p>
                  বল কত দ্রুত ও কোন দিকে যাচ্ছে, তার সঙ্গে মাধ্যাকর্ষণ মিলে বাউন্স ও গড়ানোর পথ ঠিক
                  করে।
                </p>
              </article>
              <article className="cricket-how-card">
                <span className="cricket-how-card__number">০৩</span>
                <h3>আপনার শট, আপনার রান</h3>
                <p>
                  বল ব্যাটের নাগালে এলে শট নিন। সময় ও দিক মিললে রান, বাউন্ডারি বা ছয় পাওয়া যায়।
                </p>
              </article>
            </div>
          </section>
        </main>

        <footer className="cricket-footer">মাঠে দেখা হবে।</footer>
      </div>
    </div>
  );
}

/** ব্যাটিং ও বোলিং কার্ড — ম্যাচ চলাকালীন ও ফলাফলের পাতায় একই টেবিল */
export function ScorecardTables({ card }: { card: Scorecard }) {
  const batted = card.batters.filter((b) => b.batted);
  return (
    <div className="cg-card">
      <table>
        <thead>
          <tr>
            <th>ব্যাটসম্যান</th>
            <th>রান</th>
            <th>বল</th>
            <th>৪</th>
            <th>৬</th>
            <th>SR</th>
          </tr>
        </thead>
        <tbody>
          {batted.map((b) => (
            <tr key={b.name}>
              <td>
                <span className="cg-card__name">{b.name}</span>
                <small>{b.out ?? "নট আউট"}</small>
              </td>
              <td>
                <strong>{b.runs}</strong>
              </td>
              <td>{b.balls}</td>
              <td>{b.fours}</td>
              <td>{b.sixes}</td>
              <td>{strikeRate(b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th>বোলার</th>
            <th>ওভার</th>
            <th>রান</th>
            <th>উই</th>
            <th>ডট</th>
            <th>ইকো</th>
          </tr>
        </thead>
        <tbody>
          {card.bowlers.length === 0 ? (
            <tr>
              <td colSpan={6}>এখনো কোনো বল হয়নি</td>
            </tr>
          ) : (
            card.bowlers.map((b) => (
              <tr key={b.name}>
                <td>
                  <span className="cg-card__name">{b.name}</span>
                </td>
                <td>{oversOf(b.balls)}</td>
                <td>{b.runs}</td>
                <td>
                  <strong>{b.wickets}</strong>
                </td>
                <td>{b.dots}</td>
                <td>{economy(b)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <p className="cg-card__foot">
        চার {card.fours} · ছয় {card.sixes}
      </p>
    </div>
  );
}

export const CARD_CSS = `
.cg-card { display: grid; gap: 12px; }
.cg-card table { width: 100%; border-collapse: collapse; font-size: 13px; }
.cg-card th { padding: 6px 4px; color: var(--cricket-gold, #e6b54a); font-size: 11px; text-align: right; font-weight: 800; }
.cg-card th:first-child, .cg-card td:first-child { text-align: left; }
.cg-card td { padding: 7px 4px; border-top: 1px solid rgba(255,255,255,.09); text-align: right; vertical-align: top; }
.cg-card__name { display: block; font-weight: 700; }
.cg-card small { display: block; margin-top: 2px; color: rgba(235,230,210,.6); font-size: 11px; }
.cg-card__foot { margin: 0; color: rgba(235,230,210,.7); font-size: 12px; }
`;

const CONTROL_CSS =
  `
.cg-panel {
  position: absolute; z-index: 2; left: 12px; right: 12px; bottom: 12px;
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  pointer-events: none;
}
.cg-panel > * { pointer-events: auto; }
.cg-shots.cricket-shot-controls { position: static; pointer-events: none; }
.cg-chips {
  display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px;
  padding: 5px; border-radius: 14px;
  background: oklch(0.16 0.035 157 / 82%); backdrop-filter: blur(10px);
}
.cg-label { min-width: 44px; color: var(--cricket-gold); font-size: 11px; font-weight: 800; text-align: center; }
.cg-chip {
  min-width: 64px; min-height: 36px; padding: 0 10px; cursor: pointer;
  border: 1px solid oklch(0.95 0.025 89 / 25%); border-radius: 10px;
  color: var(--cricket-cream); background: transparent; font: inherit; font-size: 12.5px; font-weight: 700;
}
.cg-chip.is-on { color: oklch(0.18 0.04 152); background: var(--cricket-gold); border-color: var(--cricket-gold); }
.cg-bowl .cg-chips { width: min(100%, 330px); justify-content: flex-start; }
.cg-bowl-btn { width: min(100%, 330px); }
.cg-target span { color: var(--cricket-gold); font-weight: 700; }
.cg-batters { flex-wrap: wrap; gap: 2px 10px; }
.cg-link { margin: 0 0 12px; padding: 6px 12px; cursor: pointer; border: 1px solid oklch(0.95 0.025 89 / 30%); border-radius: 999px; color: inherit; background: transparent; font: inherit; font-size: 13px; font-weight: 700; }
.cg-comm {
  margin: 12px 0 4px; padding: 12px 14px; border-radius: 16px;
  color: var(--cricket-cream); background: oklch(0.2 0.038 157);
  border: 1px solid oklch(0.95 0.025 89 / 14%);
}
.cg-comm__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.cg-comm__tools { display: flex; gap: 6px; }
.cg-comm__tools .cg-chip { min-height: 32px; min-width: 0; }
.cg-comm__empty { margin: 10px 0 2px; color: oklch(0.77 0.035 145); font-size: 13px; }
.cg-comm__list { display: grid; gap: 6px; margin: 10px 0 0; padding: 0; list-style: none; }
.cg-comm__item { display: flex; gap: 10px; align-items: baseline; font-size: 13.5px; line-height: 1.5; }
.cg-comm__item:first-child { font-weight: 700; }
.cg-comm__over { flex: none; min-width: 34px; color: oklch(0.77 0.035 145); font-size: 12px; font-variant-numeric: tabular-nums; }
.cg-comm__item.is-four .cg-comm__over, .cg-comm__item.is-six .cg-comm__over { color: var(--cricket-gold); }
.cg-comm__item.is-bowled .cg-comm__over, .cg-comm__item.is-caught .cg-comm__over { color: oklch(0.7 0.18 28); }
.cg-comm__item.is-over, .cg-comm__item.is-milestone { color: var(--cricket-gold); }
.cg-modal {
  position: fixed; inset: 0; z-index: 50; display: grid; place-items: end center;
  padding: 12px; background: rgba(0,0,0,.55);
}
.cg-modal__box {
  width: min(100%, 560px); max-height: 82svh; overflow: auto; padding: 16px; border-radius: 18px;
  color: var(--cricket-cream); background: oklch(0.19 0.038 157);
  display: grid; gap: 12px;
}
@media (min-width: 700px) { .cg-modal { place-items: center; } }
` + CARD_CSS;
