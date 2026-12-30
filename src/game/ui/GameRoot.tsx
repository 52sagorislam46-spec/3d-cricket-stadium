import { useState, type ReactNode } from "react";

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
import { ComingSoon, GameShell, type ShellTab } from "./Shell";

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
  en: string;
  enSub: string;
  setup?: MatchSetup;
  choices?: MatchSetup[];
}

const MODES: ModeCard[] = [
  {
    id: "quick",
    en: "QUICK MATCH",
    enSub: "2 OVERS · 3 WICKETS",
    icon: "⚡",
    title: "দ্রুত ম্যাচ",
    detail: "২ ওভার · ৩ উইকেট",
    setup: { title: "দ্রুত ম্যাচ", overs: 2, wickets: 3 },
  },
  {
    id: "t10",
    en: "T10",
    enSub: "10-OVER BLITZ",
    icon: "🔟",
    title: "T10",
    detail: "১০ ওভারের ঝড়",
    setup: { title: "T10", overs: 10, wickets: 10 },
  },
  {
    id: "t20",
    en: "T20",
    enSub: "20-OVER MATCH",
    icon: "🏏",
    title: "T20",
    detail: "২০ ওভারের ম্যাচ",
    setup: { title: "T20", overs: 20, wickets: 10 },
  },
  {
    id: "odi",
    en: "ODI",
    enSub: "50-OVER MATCH",
    icon: "🌐",
    title: "ওয়ানডে (ODI)",
    detail: "৫০ ওভারের ম্যাচ",
    setup: { title: "ওয়ানডে", overs: 50, wickets: 10 },
  },
  {
    id: "test",
    en: "TEST MATCH",
    enSub: "LONG INNINGS · 10 WICKETS",
    icon: "⚪",
    title: "টেস্ট",
    detail: "লম্বা ইনিংস · ১০ উইকেট",
    setup: { title: "টেস্ট", overs: 90, wickets: 10 },
  },
  {
    id: "league",
    en: "LEAGUE",
    enSub: "IPL & BPL STYLE FRANCHISE LEAGUE",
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
    en: "TOURNAMENT",
    enSub: "KNOCKOUT CUP",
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
    en: "INTERNATIONAL",
    enSub: "PLAY FOR YOUR COUNTRY",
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
    en: "CUSTOM MATCH",
    enSub: "CREATE YOUR OWN MATCH",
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

const SOON: Partial<Record<ShellTab, { title: string; part: number }>> = {
  modes: { title: "CHOOSE GAME MODE", part: 2 },
  tournaments: { title: "TOURNAMENTS & CHAMPIONSHIPS", part: 2 },
  events: { title: "LIVE EVENTS & CHALLENGES", part: 2 },
  squad: { title: "MY TEAM / SQUAD", part: 2 },
  profile: { title: "PROFILE", part: 3 },
  store: { title: "GAME SHOP & STORE", part: 4 },
  multiplayer: { title: "MULTIPLAYER ARENA", part: 4 },
};

// Home পাতার কার্ডগুলোর জায়গা (ছবির মতো সাজানো)
const HOME_ORDER = [
  "quick",
  "t10",
  "t20",
  "odi",
  "test",
  "league",
  "tournament",
  "international",
  "custom",
];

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
  const [tab, setTab] = useState<ShellTab>("home");
  const [notice, setNotice] = useState<string | null>(null);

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
    setTab("home");
  }

  function changeTab(next: ShellTab) {
    setTab(next);
    setOpenMode(null);
    setPending(null);
    setNotice(null);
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

  const shell = (content: ReactNode, css = "") => (
    <GameShell
      tab={tab}
      onTab={changeTab}
      onSettings={() => setNotice("⚙️ Settings অংশ ৩-এ তৈরি হবে।")}
      onMail={() => setNotice("✉️ Inbox অংশ ৪-এ তৈরি হবে।")}
    >
      <style>{LOBBY_CSS + css}</style>
      {notice && (
        <div className="gr-notice" role="status" onClick={() => setNotice(null)}>
          {notice} <span aria-hidden="true">✕</span>
        </div>
      )}
      {content}
    </GameShell>
  );

  // টস
  if (match && squad && !toss) {
    return shell(
      <div className="lobby lobby--in">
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
      </div>,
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
    return shell(
      <div className="lobby lobby--in">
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
              ← HOME
            </button>
          </div>
        </section>
      </div>,
      CARD_CSS,
    );
  }

  // ===== অংশ ১: পুরো স্ক্রিনে landscape ম্যাচ =====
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
      <CricketGame
        key={`${round}-${innings}`}
        teamName={battingTeam.name}
        matchLabel={`${squad.myTeam.short} বনাম ${squad.opponent.short} · ${match.title} · ${toBangla(match.overs)} ওভার`}
        onExit={leave}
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
    );
  }

  const soon = SOON[tab];
  if (tab !== "home" && soon) {
    return shell(
      <ComingSoon title={soon.title} part={soon.part} onHome={() => changeTab("home")} />,
    );
  }

  if (pending) {
    return shell(
      <div className="lobby lobby--in">
        <SquadSelect
          pool={pending.pool}
          onBack={() => setPending(null)}
          onConfirm={startWithSquad}
        />
      </div>,
      SQUAD_CSS,
    );
  }

  if (openMode) {
    return shell(
      <div className="lobby lobby--in">
        <section className="lobby-panel">
          <button type="button" className="lobby-back" onClick={() => setOpenMode(null)}>
            ← সব মোড
          </button>
          <h2>
            {openMode.icon} {openMode.en}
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
                {OVER_OPTIONS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`lobby-chip${customOvers === value ? " is-on" : ""}`}
                    onClick={() => setCustomOvers(value)}
                  >
                    {toBangla(value)}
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
      </div>,
    );
  }

  // ===== অংশ ১: Home পাতা =====
  const byId = new Map(MODES.map((m) => [m.id, m]));
  return shell(
    <div className="home">
      <div className="home__grid">
        {HOME_ORDER.map((id) => {
          const mode = byId.get(id);
          if (!mode) return null;
          return (
            <button
              key={mode.id}
              type="button"
              className={`home-card home-card--${mode.id}`}
              onClick={() => (mode.setup ? play(mode.setup, mode.id) : setOpenMode(mode))}
            >
              <span className="home-card__icon" aria-hidden="true">
                {mode.icon}
              </span>
              <span className="home-card__text">
                <strong>{mode.en}</strong>
                <small>{mode.enSub}</small>
              </span>
              {mode.id === "quick" && (
                <span className="gs-btn gs-btn--gold home-card__cta">PLAY NOW</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="home__extras">
        <button
          type="button"
          className="gs-btn"
          onClick={() => setNotice("🎁 Daily Rewards অংশ ৪-এ তৈরি হবে।")}
        >
          🎁 DAILY REWARDS
        </button>
        <button
          type="button"
          className="gs-btn"
          onClick={() => setNotice("🎯 Missions অংশ ৪-এ তৈরি হবে।")}
        >
          🎯 MISSIONS
        </button>
      </div>
    </div>,
    HOME_CSS,
  );
}

const HOME_CSS = `
.home { display: flex; flex-direction: column; gap: clamp(5px, 1.4vh, 10px); height: 100%; min-height: 230px; }
.home__grid {
  flex: 1; min-height: 0; display: grid; gap: clamp(5px, 1.2vh, 9px);
  grid-template-columns: 1.7fr repeat(6, 1fr);
  grid-template-rows: repeat(3, minmax(58px, 1fr));
}
.home-card {
  position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;
  gap: 2px; padding: 6px 6px 8px; text-align: center;
  border-radius: 8px; border: 1px solid rgba(214,178,94,.45);
  background: linear-gradient(180deg, rgba(23,74,58,.9), rgba(9,36,29,.95));
  box-shadow: 0 6px 14px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.1);
  transition: transform 140ms ease, border-color 140ms ease;
}
.home-card:active, .home-card:hover { transform: translateY(-2px); border-color: #f2c14e; }
.home-card__icon { font-size: clamp(20px, 5vh, 34px); line-height: 1; filter: drop-shadow(0 3px 4px rgba(0,0,0,.5)); }
.home-card__text strong { display: block; font-size: clamp(11px, 1.9vw, 16px); font-weight: 900; letter-spacing: .02em; }
.home-card__text small { display: block; font-size: clamp(7.5px, 1.1vw, 10px); font-weight: 700; color: #c9d8cf; letter-spacing: .03em; }
.home-card--quick, .home-card--test, .home-card--league {
  background:
    linear-gradient(180deg, rgba(4,20,16,.05), rgba(4,20,16,.88) 70%),
    url(/stadium-bg.webp) center 70% / cover;
}
.home-card--quick { grid-column: 1; grid-row: 1 / 3; border: 2px solid #f2c14e; }
.home-card--quick .home-card__icon { font-size: clamp(26px, 7vh, 40px); margin-bottom: auto; }
.home-card--quick .home-card__cta { margin-top: 6px; width: 86%; }
.home-card--t10 { grid-column: 2 / 4; grid-row: 1; }
.home-card--t20 { grid-column: 4 / 6; grid-row: 1; }
.home-card--odi { grid-column: 6 / 8; grid-row: 1; }
.home-card--test { grid-column: 2 / 5; grid-row: 2; }
.home-card--league { grid-column: 5 / 8; grid-row: 2; }
.home-card--test, .home-card--league { flex-direction: row; justify-content: flex-start; text-align: left; align-items: flex-end; gap: 8px; padding-left: 10px; }
.home-card--tournament { grid-column: 2 / 4; grid-row: 3; }
.home-card--international { grid-column: 4 / 6; grid-row: 3; }
.home-card--custom { grid-column: 6 / 8; grid-row: 3; }
.home__extras { flex: none; display: flex; justify-content: flex-end; gap: 8px; }
`;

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
.gr-notice {
  position: absolute; z-index: 5; top: 8px; left: 50%; transform: translateX(-50%);
  padding: 8px 14px; border-radius: 8px; cursor: pointer; white-space: nowrap;
  background: rgba(10,34,30,.95); border: 1px solid #f2c14e; font-size: 13px; font-weight: 700;
}
.lobby.lobby--in { min-height: 0; padding: 0; background: none; }
.lobby--in .lobby-panel { max-width: 760px; margin: 0 auto; background: rgba(10,34,30,.9); border-color: rgba(214,178,94,.35); }
.lobby--in .lobby-panel h2 { margin: 8px 0 10px; font-size: 20px; }
.lobby--in { font-size: 14px; }
.lobby--in .lobby-panel { padding: 12px 14px; }
.lobby--in .lobby-back { padding: 6px 12px; font-size: 12px; }
`;
