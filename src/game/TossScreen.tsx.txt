import { useState } from "react";

import type { Team } from "./SquadSelect";

// ===== ধাপ ৪: টস =====

export interface TossResult {
  userBatsFirst: boolean;
  text: string;
}

type Side = "হেড" | "টেল";

export function TossScreen({
  myTeam,
  opponent,
  onDone,
  onBack,
}: {
  myTeam: Team;
  opponent: Team;
  onDone: (result: TossResult) => void;
  onBack: () => void;
}) {
  const [call, setCall] = useState<Side | null>(null);
  const [coin, setCoin] = useState<Side | null>(null);
  const [flipping, setFlipping] = useState(false);
  const [result, setResult] = useState<TossResult | null>(null);

  const userWon = call !== null && coin !== null && call === coin;

  function flip(side: Side) {
    if (flipping) return;
    setCall(side);
    setFlipping(true);
    const landed: Side = Math.random() < 0.5 ? "হেড" : "টেল";
    window.setTimeout(() => {
      setCoin(landed);
      setFlipping(false);
      if (landed !== side) {
        const bat = Math.random() < 0.45;
        setResult({
          userBatsFirst: !bat,
          text: `${opponent.name} টস জিতে ${bat ? "ব্যাটিং" : "বোলিং"} নিয়েছে`,
        });
      }
    }, 1500);
  }

  function choose(bat: boolean) {
    setResult({
      userBatsFirst: bat,
      text: `${myTeam.name} টস জিতে ${bat ? "ব্যাটিং" : "বোলিং"} নিয়েছে`,
    });
  }

  return (
    <section className="lobby-panel toss">
      <style>{TOSS_CSS}</style>
      <button type="button" className="lobby-back" onClick={onBack} disabled={flipping}>
        ← দল বদলান
      </button>
      <h2>টস</h2>
      <p className="toss__teams">
        <span style={{ background: myTeam.color }}>{myTeam.short}</span> বনাম{" "}
        <span style={{ background: opponent.color }}>{opponent.short}</span>
      </p>

      <div className={`toss__coin${flipping ? " is-flipping" : ""}`} aria-live="polite">
        {flipping ? "🪙" : (coin ?? "🪙")}
      </div>

      {call === null && (
        <>
          <p className="toss__hint">অধিনায়ক হিসেবে আপনি ডাকুন—হেড না টেল?</p>
          <div className="toss__row">
            <button type="button" className="lobby-play" onClick={() => flip("হেড")}>
              হেড
            </button>
            <button type="button" className="lobby-play" onClick={() => flip("টেল")}>
              টেল
            </button>
          </div>
        </>
      )}

      {flipping && <p className="toss__hint">কয়েন ঘুরছে… আপনি ডেকেছেন {call}</p>}

      {!flipping && coin && !result && userWon && (
        <>
          <p className="toss__win">🎉 {coin} পড়েছে — আপনি টস জিতেছেন! কী নেবেন?</p>
          <div className="toss__row">
            <button type="button" className="lobby-play" onClick={() => choose(true)}>
              🏏 ব্যাটিং
            </button>
            <button type="button" className="lobby-play" onClick={() => choose(false)}>
              ⚾ বোলিং
            </button>
          </div>
        </>
      )}

      {result && (
        <>
          <p className="toss__win">
            {coin} পড়েছে · {result.text}
          </p>
          <p className="toss__hint">
            {result.userBatsFirst
              ? "আপনি প্রথমে ব্যাট করবেন, তারপর প্রতিপক্ষকে আটকাতে বল করবেন।"
              : "আপনি প্রথমে বল করবেন, তারপর টার্গেট তাড়া করবেন।"}
          </p>
          <button type="button" className="lobby-play" onClick={() => onDone(result)}>
            ম্যাচ শুরু করুন 🏟️
          </button>
        </>
      )}
    </section>
  );
}

const TOSS_CSS = `
.toss { text-align: center; }
.toss .lobby-back { display: block; }
.toss__teams { display: flex; justify-content: center; align-items: center; gap: 10px; color: var(--l-muted); font-weight: 700; }
.toss__teams span { padding: 6px 12px; border-radius: 10px; color: #fff; font-weight: 800; }
.toss__coin {
  display: grid; place-items: center; width: 120px; height: 120px; margin: 22px auto;
  border-radius: 50%; font-size: 30px; font-weight: 900; color: oklch(0.25 0.05 80);
  background: radial-gradient(circle at 35% 30%, oklch(0.93 0.12 90), var(--l-gold) 60%, oklch(0.6 0.12 70));
  box-shadow: 0 14px 40px oklch(0.08 0.02 156 / 45%);
}
.toss__coin.is-flipping { animation: toss-flip 1.5s cubic-bezier(.2,.7,.3,1); }
@keyframes toss-flip {
  0% { transform: translateY(0) rotateX(0); }
  45% { transform: translateY(-90px) rotateX(1080deg); }
  100% { transform: translateY(0) rotateX(2160deg); }
}
.toss__row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.toss__hint { color: var(--l-muted); font-size: 14px; line-height: 1.6; }
.toss__win { color: var(--l-gold); font-size: 16px; font-weight: 800; line-height: 1.6; }
`;
