import { useEffect, useState, type ReactNode } from "react";

// ===== অংশ ১: Landscape (ফোন কাত করা) গেমের কাঠামো =====
// ছবিগুলো public/ ফোল্ডারে থাকে।

export type ShellTab =
  "home" | "modes" | "squad" | "tournaments" | "multiplayer" | "store" | "events" | "profile";

const TOP_TABS: Array<{ id: ShellTab; label: string }> = [
  { id: "home", label: "HOME" },
  { id: "modes", label: "PLAY" },
  { id: "squad", label: "MY TEAM" },
  { id: "tournaments", label: "TOURNAMENTS" },
  { id: "multiplayer", label: "MULTIPLAYER" },
  { id: "store", label: "SHOP" },
];

const BOTTOM_TABS: Array<{ id: ShellTab; label: string; icon: string }> = [
  { id: "home", label: "HOME", icon: "🏠" },
  { id: "squad", label: "SQUAD", icon: "👥" },
  { id: "events", label: "EVENTS", icon: "📅" },
  { id: "modes", label: "MODES", icon: "🎯" },
  { id: "store", label: "STORE", icon: "🛒" },
  { id: "profile", label: "PROFILE", icon: "👤" },
];

// এখনকার জন্য নমুনা হিসাব — অংশ ৩ ও ৪-এ এগুলো আসল (সেভ করা) হবে
const WALLET = { coins: 48500, gems: 1500, tickets: 40, energy: 100, energyMax: 100 };
const PROFILE = { name: "CRICKETER_07", level: 25, xp: 4850, xpMax: 6000 };

const fmt = (n: number) => n.toLocaleString("en-US");

/** ফুলস্ক্রিন করে ফোন কাত করা অবস্থায় আটকে রাখার চেষ্টা (Android Chrome-এ কাজ করে) */
export async function goLandscape() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen();
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    await orientation.lock?.("landscape");
  } catch {
    // iPhone বা কিছু ব্রাউজারে লক হয় না — তখন নিজে ফোন কাত করতে হবে
  }
}

/** ফোন লম্বালম্বি থাকলে "ফোন কাত করুন" দেখায় */
export function RotateHint() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className="gs-rotate" role="dialog" aria-label="ফোন কাত করুন">
      <div className="gs-rotate__phone" aria-hidden="true">
        📱
      </div>
      <h2>ফোনটা কাত করুন</h2>
      <p>এই গেমটা আড়াআড়ি (landscape) ভাবে খেলার জন্য বানানো।</p>
      <button type="button" className="gs-btn gs-btn--gold" onClick={() => void goLandscape()}>
        ফুলস্ক্রিনে খেলুন ⛶
      </button>
      <button type="button" className="gs-rotate__skip" onClick={() => setDismissed(true)}>
        এভাবেই দেখব
      </button>
    </div>
  );
}

export function GameShell({
  tab,
  onTab,
  onSettings,
  onMail,
  children,
}: {
  tab: ShellTab;
  onTab: (tab: ShellTab) => void;
  onSettings?: () => void;
  onMail?: () => void;
  children: ReactNode;
}) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const update = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  return (
    <div className="gs">
      <style>{SHELL_CSS}</style>
      <RotateHint />

      <header className="gs-top">
        <button type="button" className="gs-logo" onClick={() => onTab("home")} aria-label="Home">
          <img src="/logo.webp" alt="3D Cricket Stadium" />
        </button>
        <div className="gs-top__right">
          <div className="gs-wallet" aria-label="আপনার সম্পদ">
            <span className="gs-pill">
              <i>🪙</i>
              {fmt(WALLET.coins)}
            </span>
            <span className="gs-pill">
              <i>💎</i>
              {fmt(WALLET.gems)}
              <b className="gs-plus" onClick={() => onTab("store")}>
                +
              </b>
            </span>
            <span className="gs-pill">
              <i>🎟️</i>
              {WALLET.tickets}
            </span>
            <span className="gs-pill">
              <i>⚡</i>
              {WALLET.energy}/{WALLET.energyMax}
              <b className="gs-plus" onClick={() => onTab("store")}>
                +
              </b>
            </span>
            <button type="button" className="gs-icon" aria-label="Settings" onClick={onSettings}>
              ⚙️
            </button>
            <button type="button" className="gs-icon" aria-label="Inbox" onClick={onMail}>
              ✉️
            </button>
            {!full && (
              <button
                type="button"
                className="gs-icon"
                aria-label="ফুলস্ক্রিন"
                onClick={() => void goLandscape()}
              >
                ⛶
              </button>
            )}
          </div>
          <nav className="gs-tabs" aria-label="প্রধান মেনু">
            {TOP_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`gs-tab${tab === t.id ? " is-on" : ""}`}
                onClick={() => onTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <aside className="gs-hero" aria-hidden="false">
        <img className="gs-hero__img" src="/hero-player.webp" alt="" />
        <div className="gs-profile">
          <div className="gs-profile__row">
            <span className="gs-profile__avatar">🧑</span>
            <div>
              <strong>{PROFILE.name}</strong>
              <small>Level {PROFILE.level}</small>
            </div>
          </div>
          <div className="gs-bar">
            <span style={{ width: `${(PROFILE.xp / PROFILE.xpMax) * 100}%` }} />
          </div>
          <div className="gs-profile__row">
            <span className="gs-profile__badge">🛡️</span>
            <small>Custom team badge</small>
          </div>
        </div>
      </aside>

      <main className="gs-main">{children}</main>

      <nav className="gs-bottom" aria-label="নিচের মেনু">
        {BOTTOM_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`gs-btab${tab === t.id ? " is-on" : ""}`}
            onClick={() => onTab(t.id)}
          >
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

/** যে পাতাগুলো পরের অংশে তৈরি হবে, সেগুলোর জন্য সাময়িক পাতা */
export function ComingSoon({
  title,
  part,
  onHome,
}: {
  title: string;
  part: number;
  onHome: () => void;
}) {
  return (
    <section className="gs-panel gs-soon">
      <h2>{title}</h2>
      <p>এই পাতাটা অংশ {part}-এ তৈরি হবে। এখন Home থেকে যেকোনো মোডে খেলতে পারবেন।</p>
      <button type="button" className="gs-btn gs-btn--gold" onClick={onHome}>
        HOME-এ যান
      </button>
    </section>
  );
}

export const SHELL_CSS = `
.gs {
  --g-deep: #0b1f1a;
  --g-panel: rgba(10, 34, 30, .86);
  --g-panel-2: rgba(18, 52, 44, .92);
  --g-line: rgba(214, 178, 94, .35);
  --g-gold: #f2c14e;
  --g-gold-2: #d99a1e;
  --g-cream: #f5efdc;
  --g-muted: #a9c3b6;
  --g-green: #1f7a4d;
  --top-h: clamp(54px, 15vh, 74px);
  --bot-h: clamp(30px, 9vh, 42px);
  position: fixed; inset: 0; overflow: hidden;
  display: grid;
  grid-template-columns: minmax(150px, 24vw) 1fr;
  grid-template-rows: var(--top-h) 1fr var(--bot-h);
  grid-template-areas: "top top" "hero main" "bot bot";
  color: var(--g-cream);
  font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
  background: var(--g-deep) url(/stadium-bg.webp) center / cover no-repeat;
  user-select: none; -webkit-user-select: none;
}
.gs::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(4,20,16,.35), rgba(4,20,16,.15) 40%, rgba(4,20,16,.55));
}
.gs > * { position: relative; }
.gs button { font: inherit; color: inherit; cursor: pointer; }

/* উপরের বার */
.gs-top {
  grid-area: top; z-index: 3; display: flex; align-items: stretch;
  background: linear-gradient(180deg, #0f3a2c, #0b2b22);
  border-bottom: 2px solid var(--g-gold-2);
  box-shadow: 0 4px 14px rgba(0,0,0,.45);
}
.gs-logo {
  flex: none; width: clamp(110px, 17vw, 170px); padding: 0 6px; border: 0; background: transparent;
  display: grid; place-items: center; position: relative; z-index: 2;
}
.gs-logo img { width: 100%; max-height: calc(var(--top-h) + 22px); object-fit: contain; margin-bottom: -22px; filter: drop-shadow(0 4px 6px rgba(0,0,0,.5)); }
.gs-top__right { flex: 1; min-width: 0; display: grid; grid-template-rows: 1fr 1fr; }
.gs-wallet {
  display: flex; align-items: center; justify-content: flex-end; gap: clamp(4px, 1vw, 10px);
  padding: 0 clamp(6px, 1.4vw, 16px); overflow: hidden;
}
.gs-pill {
  display: inline-flex; align-items: center; gap: 4px; height: 70%; max-height: 26px; padding: 0 8px 0 4px;
  border-radius: 999px; background: rgba(0,0,0,.45); border: 1px solid rgba(255,255,255,.12);
  font-size: clamp(10px, 1.5vw, 13px); font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums;
}
.gs-pill i { font-style: normal; font-size: 1.15em; }
.gs-plus {
  display: inline-grid; place-items: center; width: 16px; height: 16px; margin-left: 2px; border-radius: 4px;
  background: linear-gradient(180deg, var(--g-gold), var(--g-gold-2)); color: #3a2400; font-size: 13px; line-height: 1; cursor: pointer;
}
.gs-icon { border: 0; background: transparent; font-size: clamp(14px, 2.2vw, 19px); padding: 2px 4px; }
.gs-tabs {
  display: flex; align-items: stretch; gap: 2px; padding-left: clamp(4px, 1vw, 12px);
  background: rgba(0,0,0,.25); overflow-x: auto; scrollbar-width: none;
}
.gs-tabs::-webkit-scrollbar { display: none; }
.gs-tab {
  flex: none; padding: 0 clamp(8px, 1.8vw, 20px); border: 0; background: transparent;
  font-size: clamp(10px, 1.6vw, 14px); font-weight: 900; letter-spacing: .03em; color: var(--g-cream);
  border-bottom: 3px solid transparent;
}
.gs-tab.is-on { color: var(--g-gold); background: linear-gradient(180deg, rgba(242,193,78,.06), rgba(242,193,78,.2)); border-bottom-color: var(--g-gold); }

/* বাঁ পাশের খেলোয়াড় */
.gs-hero { grid-area: hero; min-height: 0; display: flex; align-items: flex-end; justify-content: center; pointer-events: none; }
.gs-hero__img { position: absolute; left: 50%; bottom: 0; height: 94%; max-width: 135%; transform: translateX(-46%); object-fit: contain; object-position: bottom; filter: drop-shadow(0 10px 18px rgba(0,0,0,.55)); }
.gs-profile {
  position: absolute; left: clamp(6px, 1.4vw, 16px); bottom: clamp(6px, 2vh, 16px); width: min(150px, 88%);
  display: grid; gap: 4px; padding: 6px 8px; border-radius: 8px; pointer-events: auto;
  background: var(--g-panel); border: 1px solid var(--g-line); box-shadow: 0 6px 16px rgba(0,0,0,.4);
}
.gs-profile__row { display: flex; align-items: center; gap: 6px; }
.gs-profile__row strong { display: block; font-size: 11px; letter-spacing: .02em; }
.gs-profile__row small { display: block; font-size: 10px; color: var(--g-muted); }
.gs-profile__avatar, .gs-profile__badge { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; background: #22513f; font-size: 14px; }
.gs-bar { height: 4px; border-radius: 4px; background: rgba(255,255,255,.15); overflow: hidden; }
.gs-bar span { display: block; height: 100%; background: linear-gradient(90deg, var(--g-gold-2), var(--g-gold)); }

/* মাঝের অংশ */
.gs-main {
  grid-area: main; min-height: 0; min-width: 0; overflow-y: auto; overscroll-behavior: contain;
  padding: clamp(6px, 2vh, 16px) clamp(8px, 1.6vw, 20px) clamp(6px, 2vh, 14px) 0;
}

/* নিচের বার */
.gs-bottom {
  grid-area: bot; z-index: 3; display: grid; grid-template-columns: repeat(6, 1fr);
  background: linear-gradient(180deg, #123c2e, #0a271f); border-top: 1px solid var(--g-line);
}
.gs-btab {
  display: flex; align-items: center; justify-content: center; gap: 6px; border: 0; background: transparent;
  font-size: clamp(10px, 1.7vw, 14px); font-weight: 900; letter-spacing: .03em; color: var(--g-cream);
  border-right: 1px solid rgba(255,255,255,.06);
}
.gs-btab.is-on { color: var(--g-gold); background: linear-gradient(180deg, rgba(31,122,77,.5), rgba(31,122,77,.85)); box-shadow: inset 0 3px 0 var(--g-gold); }

/* সাধারণ প্যানেল ও বোতাম */
.gs-panel {
  padding: clamp(10px, 2.4vh, 18px); border-radius: 10px;
  background: var(--g-panel); border: 1px solid var(--g-line); box-shadow: 0 10px 26px rgba(0,0,0,.45);
  backdrop-filter: blur(6px);
}
.gs-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 30px; padding: 0 14px;
  border-radius: 6px; border: 1px solid rgba(255,255,255,.18); background: rgba(0,0,0,.35);
  font-size: clamp(10px, 1.5vw, 13px); font-weight: 900; letter-spacing: .03em;
}
.gs-btn--gold { color: #3a2400 !important; border-color: #ffd97a; background: linear-gradient(180deg, #ffd66b, #e0a21f); box-shadow: 0 3px 0 #9b6a0c; }
.gs-soon { max-width: 520px; margin: 4vh auto 0; text-align: center; }
.gs-soon h2 { margin: 0 0 8px; color: var(--g-gold); font-size: 22px; letter-spacing: .04em; }
.gs-soon p { margin: 0 0 14px; color: var(--g-muted); font-size: 14px; line-height: 1.6; }

/* ফোন লম্বালম্বি থাকলে */
.gs-rotate {
  position: fixed; inset: 0; z-index: 100; display: none;
  flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center;
  background: radial-gradient(circle at 50% 30%, #17503b, #06140f 70%); color: #f5efdc;
}
.gs-rotate h2 { margin: 0; font-size: 24px; }
.gs-rotate p { margin: 0 0 8px; color: #a9c3b6; font-size: 14px; }
.gs-rotate__phone { font-size: 64px; animation: gs-turn 2.2s ease-in-out infinite; }
.gs-rotate__skip { margin-top: 4px; border: 0; background: transparent; color: #a9c3b6; text-decoration: underline; font-size: 13px; }
@keyframes gs-turn { 0%, 30% { transform: rotate(0); } 60%, 100% { transform: rotate(-90deg); } }
@media (orientation: portrait) { .gs-rotate { display: flex; } }
`;
