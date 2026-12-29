import { useState } from "react";

import { setAiSkill, setMatchRules } from "../sim/cricket";
import { CARD_CSS, CricketGame, ScorecardTables, type InningsSummary } from "./CricketGame";
import {
  SQUAD_CSS,
  SquadSelect,
  bestEleven,
  type Player,
  type SquadChoice,
  type Team,
  type TeamPool,
} from "./SquadSelect";
import { TossScreen, type TossResult } from "./TossScreen";

// ===== ধাপ ২: লবি ও খেলার মোড =====

interface MatchSetup {
  title: string;
  overs: number;
  wickets: number;
}

interface ModeCard {
  id: string;
  icon: string;
  title: string;
  detail: string;
  setup?: MatchSetup;
  choices?: MatchSetup[];
}

const MODES: ModeCard[] = [
  {
    id: "quick",
    icon: "⚡",
    title: "দ্রুত ম্যাচ",
    detail: "২ ওভার · ৩ উইকেট",
    setup: { title: "দ্রুত ম্যাচ", overs: 2, wickets: 3 },
  },
  {
    id: "t10",
    icon: "🔟",
    title: "T10",
    detail: "১০ ওভারের ঝড়",
    setup: { title: "T10", overs: 10, wickets: 10 },
  },
  {
    id: "t20",
    icon: "🏏",
    title: "T20",
    detail: "২০ ওভারের ম্যাচ",
    setup: { title: "T20", overs: 20, wickets: 10 },
  },
  {
    id: "odi",
    icon: "🌐",
    title: "ওয়ানডে (ODI)",
    detail: "৫০ ওভারের ম্যাচ",
    setup: { title: "ওয়ানডে", overs: 50, wickets: 10 },
  },
  {
    id: "test",
    icon: "⚪",
    title: "টেস্ট",
    detail: "লম্বা ইনিংস · ১০ উইকেট",
    setup: { title: "টেস্ট", overs: 90, wickets: 10 },
  },
  {
    id: "league",
    icon: "🏆",
    title: "লিগ",
    detail: "IPL ও BPL-এর মতো ফ্র্যাঞ্চাইজি লিগ",
    choices: [
      { title: "মেগা প্রিমিয়ার লিগ (IPL-এর মতো)", overs: 20, wickets: 10 },
      { title: "বঙ্গ ক্রিকেট লিগ (BPL-এর মতো)", overs: 20, wickets: 10 },
    ],
  },
  {
    id: "tournament",
    icon: "🥇",
    title: "টুর্নামেন্ট",
    detail: "নকআউট কাপ",
    choices: [
      { title: "টুর্নামেন্ট · T10", overs: 10, wickets: 10 },
      { title: "টুর্নামেন্ট · T20", overs: 20, wickets: 10 },
      { title: "টুর্নামেন্ট · ওয়ানডে", overs: 50, wickets: 10 },
    ],
  },
  {
    id: "international",
    icon: "🌍",
    title: "আন্তর্জাতিক",
    detail: "দেশের হয়ে খেলুন",
    choices: [
      { title: "আন্তর্জাতিক · T20", overs: 20, wickets: 10 },
      { title: "আন্তর্জাতিক · ওয়ানডে", overs: 50, wickets: 10 },
      { title: "আন্তর্জাতিক · টেস্ট", overs: 90, wickets: 10 },
    ],
  },
  {
    id: "custom",
    icon: "⚙️",
    title: "কাস্টম",
    detail: "ওভার ও উইকেট নিজে ঠিক করুন",
  },
];

const OVER_OPTIONS = [1, 2, 5, 10, 20, 50];
const WICKET_OPTIONS = [1, 3, 5, 10];

const toBangla = (value: number) =>
  String(value).replace(/\d/g, (digit) => "০১২৩৪৫৬৭৮৯"[Number(digit)] ?? digit);

// ===== ধাপ ৪ ও ৫: টস, দুই ইনিংস ও ফলাফল =====
function bowlingOrder(players: Player[]): string[] {
  return [...players]
    .filter((p) => p.role === "বোলার" || p.role === "অলরাউন্ডার")
    .sort((a, b) => b.bowl - a.bowl)
    .slice(0, 5)
    .map((p) => p.name);
}

function overs(balls: number) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export function GameRoot() {
  const [toss, setToss] = useState<TossResult | null>(null);
  const [innings, setInnings] = useState<1 | 2>(1);
  const [first, setFirst] = useState<InningsSummary | null>(null);
  const [final, setFinal] = useState<InningsSummary | null>(null);
  const [round, setRound] = useState(0);

  const [match, setMatch] = useState<MatchSetup | null>(null);
  const [openMode, setOpenMode] = useState<ModeCard | null>(null);
  const [customOvers, setCustomOvers] = useState(5);
  const [customWickets, setCustomWickets] = useState(10);
  const [pending, setPending] = useState<{ setup: MatchSetup; pool: TeamPool } | null>(null);
  const [squad, setSquad] = useState<SquadChoice | null>(null);

  function play(setup: MatchSetup, modeId = openMode?.id ?? "") {
    const pool: TeamPool = ["international", "odi", "test"].includes(modeId) ? "country" : "club";
    setPending({ setup, pool });
    setOpenMode(null);
  }

  function startWithSquad(choice: SquadChoice) {
    if (!pending) return;
    setSquad(choice);
    setMatch(pending.setup);
    setPending(null);
    setToss(null);
  }

  function leave() {
    setMatch(null);
    setSquad(null);
    setToss(null);
    setFirst(null);
    setFinal(null);
    setInnings(1);
  }

  function beginInnings(
    no: 1 | 2,
    setup: MatchSetup,
    tossResult: TossResult,
    target: number,
    opp: Team,
  ) {
    const userBatting = no === 1 ? tossResult.userBatsFirst : !tossResult.userBatsFirst;
    const oppXi = bestEleven(opp);
    setAiSkill(oppXi.slice(0, 6).reduce((sum, p) => sum + p.bat, 0) / 6 / 100);
    setMatchRules(setup.overs * 6, Math.min(setup.wickets, 10), target, userBatting);
    setInnings(no);
    setRound((r) => r + 1);
  }

  // টস
  if (match && squad && !toss) {
    return (
      <div className="lobby">
        <style>{LOBBY_CSS}</style>
        <div className="lobby__inner">
          <TossScreen
            myTeam={squad.myTeam}
            opponent={squad.opponent}
            onBack={() => {
              setPending({
                setup: match,
                pool: squad.myTeam.id.startsWith("country") ? "country" : "club",
              });
              setMatch(null);
              setSquad(null);
            }}
            onDone={(result) => {
              setToss(result);
              setFirst(null);
              setFinal(null);
              beginInnings(1, match, result, 0, squad.opponent);
            }}
          />
        </div>
      </div>
    );
  }

  // ম্যাচের ফলাফল
  if (match && squad && toss && first && final) {
    const chasingTeam = toss.userBatsFirst ? squad.opponent : squad.myTeam;
    const settingTeam = toss.userBatsFirst ? squad.myTeam : squad.opponent;
    const won = final.score > first.score;
    const tie = final.score === first.score;
    const winner = tie ? null : won ? chasingTeam : settingTeam;
    const margin = won
      ? `${Math.min(match.wickets, 10) - final.wickets} উইকেটে`
      : `${first.score - final.score} রানে`;
    const userWon = winner?.id === squad.myTeam.id;
    // ===== ধাপ ৭: ম্যাচসেরা — রান + উইকেটের হিসাবে =====
    const performers = [first, final].flatMap((inn) => [
      ...inn.card.batters.map((b) => ({
        name: b.name,
        points: b.runs + b.sixes * 2,
        text: `${b.runs} রান (${b.balls} বল)`,
      })),
      ...inn.card.bowlers.map((b) => ({
        name: b.name,
        points: b.wickets * 22 - b.runs * 0.3,
        text: `${b.wickets} উইকেট, ${b.runs} রান দিয়ে`,
      })),
    ]);
    const best = performers.sort((a, b) => b.points - a.points)[0];
    return (
      <div className="lobby">
        <style>{LOBBY_CSS + CARD_CSS}</style>
        <div className="lobby__inner">
          <section className="lobby-panel result">
            <p className="lobby__eyebrow">ম্যাচ শেষ · {match.title}</p>
            <h2>{tie ? "ম্যাচ টাই! 🤝" : userWon ? "আপনি জিতেছেন! 🏆" : "এবার হেরে গেলেন"}</h2>
            <p className="result__line">
              {winner ? `${winner.name} ${margin} জিতেছে` : "দুই দলের রান সমান"}
            </p>
            <div className="result__card">
              <div>
                <span>{settingTeam.name}</span>
                <strong>
                  {first.score}/{first.wickets}
                </strong>
                <small>{overs(first.balls)} ওভার</small>
              </div>
              <div>
                <span>{chasingTeam.name}</span>
                <strong>
                  {final.score}/{final.wickets}
                </strong>
                <small>{overs(final.balls)} ওভার</small>
              </div>
            </div>
            {best && (
              <p className="result__best">
                🏅 ম্যাচসেরা: <strong>{best.name}</strong> · {best.text}
              </p>
            )}
            <p className="result__line">{toss.text}</p>
            <details className="result__details">
              <summary>📋 {settingTeam.name}-এর স্কোরকার্ড</summary>
              <ScorecardTables card={first.card} />
            </details>
            <details className="result__details">
              <summary>📋 {chasingTeam.name}-এর স্কোরকার্ড</summary>
              <ScorecardTables card={final.card} />
            </details>
            <div className="result__row">
              <button
                type="button"
                className="lobby-play"
                onClick={() => {
                  setToss(null);
                  setFirst(null);
                  setFinal(null);
                }}
              >
                আবার খেলুন ↻
              </button>
              <button type="button" className="lobby-back" onClick={leave}>
                ← লবি
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (match && squad && toss) {
    const userBatting = innings === 1 ? toss.userBatsFirst : !toss.userBatsFirst;
    const battingTeam = userBatting ? squad.myTeam : squad.opponent;
    const userLineup = squad.lineup.map((p) =>
      p.id === squad.captainId ? `${p.name} (অধি.)` : p.name,
    );
    const oppXi = bestEleven(squad.opponent);
    const note =
      innings === 1 ? toss.text : `লক্ষ্য ${(first?.score ?? 0) + 1} রান · ${match.overs * 6} বলে`;
    return (
      <div className="lobby-game">
        <style>{LOBBY_CSS}</style>
        <div className="lobby-topbar">
          <button type="button" className="lobby-back" onClick={leave}>
            ← লবি
          </button>
          <span className="lobby-topbar__mode">
            {squad.myTeam.short} বনাম {squad.opponent.short} · {match.title} ·{" "}
            {toBangla(match.overs)} ওভার
          </span>
        </div>
        <CricketGame
          key={`${round}-${innings}`}
          teamName={battingTeam.name}
          lineup={userBatting ? userLineup : oppXi.map((p) => p.name)}
          bowlers={userBatting ? bowlingOrder(oppXi) : bowlingOrder(squad.lineup)}
          fielders={userBatting ? oppXi.map((p) => p.name) : squad.lineup.map((p) => p.name)}
          userBatting={userBatting}
          inningsNo={innings}
          note={note}
          onInningsEnd={(summary) => {
            if (innings === 1) {
              setFirst(summary);
              beginInnings(2, match, toss, summary.score + 1, squad.opponent);
            } else {
              setFinal(summary);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="lobby">
      <style>{LOBBY_CSS + SQUAD_CSS}</style>
      <div className="lobby__inner">
        <header className="lobby__header">
          <p className="lobby__eyebrow">মাঠের লড়াই · 3D ক্রিকেট</p>
          <h1>কোন ম্যাচ খেলবেন?</h1>
          <p className="lobby__sub">একটা মোড বেছে নিন, তারপর মাঠে নামুন।</p>
        </header>

        {pending ? (
          <SquadSelect
            pool={pending.pool}
            onBack={() => setPending(null)}
            onConfirm={startWithSquad}
          />
        ) : openMode === null ? (
          <div className="lobby__grid">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className="lobby-card"
                onClick={() => (mode.setup ? play(mode.setup, mode.id) : setOpenMode(mode))}
              >
                <span className="lobby-card__icon" aria-hidden="true">
                  {mode.icon}
                </span>
                <span className="lobby-card__title">{mode.title}</span>
                <span className="lobby-card__detail">{mode.detail}</span>
              </button>
            ))}
          </div>
        ) : (
          <section className="lobby-panel">
            <button type="button" className="lobby-back" onClick={() => setOpenMode(null)}>
              ← সব মোড
            </button>
            <h2>
              {openMode.icon} {openMode.title}
            </h2>

            {openMode.choices ? (
              <div className="lobby-list">
                {openMode.choices.map((choice) => (
                  <button
                    key={choice.title}
                    type="button"
                    className="lobby-list__item"
                    onClick={() => play(choice)}
                  >
                    <span>{choice.title}</span>
                    <span className="lobby-list__meta">{toBangla(choice.overs)} ওভার →</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="lobby-custom">
                <p className="lobby-custom__label">ওভার</p>
                <div className="lobby-chips">
                  {OVER_OPTIONS.map((overs) => (
                    <button
                      key={overs}
                      type="button"
                      className={`lobby-chip${customOvers === overs ? " is-on" : ""}`}
                      onClick={() => setCustomOvers(overs)}
                    >
                      {toBangla(overs)}
                    </button>
                  ))}
                </div>
                <p className="lobby-custom__label">উইকেট</p>
                <div className="lobby-chips">
                  {WICKET_OPTIONS.map((wickets) => (
                    <button
                      key={wickets}
                      type="button"
                      className={`lobby-chip${customWickets === wickets ? " is-on" : ""}`}
                      onClick={() => setCustomWickets(wickets)}
                    >
                      {toBangla(wickets)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="lobby-play"
                  onClick={() =>
                    play({ title: "কাস্টম", overs: customOvers, wickets: customWickets })
                  }
                >
                  মাঠে নামুন 🏏
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

const LOBBY_CSS = `
.lobby, .lobby-topbar {
  --l-night: oklch(0.17 0.035 158);
  --l-cream: oklch(0.95 0.025 89);
  --l-muted: oklch(0.77 0.035 145);
  --l-gold: oklch(0.79 0.13 80);
  --l-line: oklch(0.95 0.025 89 / 18%);
  color: var(--l-cream);
  font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
}
.lobby {
  min-height: 100svh;
  padding: 28px clamp(16px, 4vw, 52px) 40px;
  background:
    radial-gradient(ellipse at 50% -18%, oklch(0.34 0.065 151 / 72%), transparent 58%),
    linear-gradient(155deg, oklch(0.19 0.039 156), var(--l-night) 62%);
}
.lobby__inner { width: min(100%, 980px); margin-inline: auto; }
.lobby__eyebrow { margin: 0 0 8px; color: var(--l-gold); font-size: 12px; font-weight: 700; letter-spacing: .12em; }
.lobby__header h1 { margin: 0; font-size: clamp(28px, 6vw, 44px); letter-spacing: -.03em; }
.lobby__sub { margin: 8px 0 24px; color: var(--l-muted); font-size: 14px; }
.lobby__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.lobby-card {
  display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
  min-height: 128px; padding: 16px; text-align: left; cursor: pointer;
  color: inherit; font: inherit;
  border: 1px solid var(--l-line); border-radius: 18px;
  background: oklch(0.21 0.038 157 / 85%);
  transition: transform 160ms ease, border-color 160ms ease;
}
.lobby-card:hover, .lobby-card:focus-visible { transform: translateY(-2px); border-color: var(--l-gold); outline: none; }
.lobby-card__icon { font-size: 26px; }
.lobby-card__title { font-size: 17px; font-weight: 800; }
.lobby-card__detail { color: var(--l-muted); font-size: 12.5px; line-height: 1.5; }
.lobby-panel {
  padding: 20px; border: 1px solid var(--l-line); border-radius: 20px;
  background: oklch(0.21 0.038 157 / 85%);
}
.lobby-panel h2 { margin: 14px 0 16px; font-size: 24px; }
.lobby-back {
  padding: 8px 14px; border: 1px solid var(--l-line); border-radius: 999px; cursor: pointer;
  color: var(--l-cream); background: transparent; font: inherit; font-size: 13px; font-weight: 700;
}
.lobby-list { display: grid; gap: 10px; }
.lobby-list__item {
  display: flex; justify-content: space-between; align-items: center; gap: 12px;
  min-height: 56px; padding: 0 16px; cursor: pointer; text-align: left;
  color: inherit; font: inherit; font-size: 15px; font-weight: 700;
  border: 1px solid var(--l-line); border-radius: 14px; background: oklch(0.17 0.035 158);
}
.lobby-list__item:hover { border-color: var(--l-gold); }
.lobby-list__meta { color: var(--l-gold); font-size: 13px; white-space: nowrap; }
.lobby-custom__label { margin: 4px 0 8px; color: var(--l-muted); font-size: 13px; font-weight: 700; }
.lobby-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.lobby-chip {
  min-width: 52px; min-height: 44px; padding: 0 14px; cursor: pointer;
  color: inherit; font: inherit; font-weight: 800;
  border: 1px solid var(--l-line); border-radius: 12px; background: oklch(0.17 0.035 158);
}
.lobby-chip.is-on { color: oklch(0.18 0.04 152); background: var(--l-gold); border-color: var(--l-gold); }
.lobby-play {
  width: 100%; min-height: 52px; margin-top: 6px; cursor: pointer; border: 0; border-radius: 12px;
  color: oklch(0.18 0.04 152); background: var(--l-gold); font: inherit; font-size: 16px; font-weight: 800;
}
.lobby-topbar {
  display: flex; align-items: center; gap: 12px;
  padding: 10px clamp(14px, 3.5vw, 52px);
  background: oklch(0.15 0.03 158);
  border-bottom: 1px solid var(--l-line);
}
.lobby-topbar__mode { color: var(--l-gold); font-size: 13px; font-weight: 700; }
.result { text-align: center; }
.result h2 { font-size: 30px; }
.result__line { color: var(--l-muted); font-size: 14px; line-height: 1.6; }
.result__card { display: grid; gap: 10px; margin: 16px 0; }
.result__card div {
  display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px 12px; padding: 14px 16px;
  text-align: left; border: 1px solid var(--l-line); border-radius: 14px; background: oklch(0.17 0.035 158);
}
.result__card span { font-weight: 800; }
.result__card strong { grid-row: span 2; color: var(--l-gold); font-size: 24px; }
.result__card small { color: var(--l-muted); }
.result__row { display: grid; gap: 10px; justify-items: center; }
.result__best { margin: 4px 0 8px; font-size: 15px; }
.result__best strong { color: var(--l-gold); }
.result__details {
  margin: 10px 0; padding: 10px 14px; text-align: left;
  border: 1px solid var(--l-line); border-radius: 14px; background: oklch(0.17 0.035 158);
}
.result__details summary { cursor: pointer; font-weight: 800; }
.result__details .cg-card { margin-top: 10px; }
`;
