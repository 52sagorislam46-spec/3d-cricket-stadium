import { useMemo, useState } from "react";

// ===== ধাপ ৩: দল ও স্কোয়াড =====

export type Role = "ব্যাটসম্যান" | "উইকেটকিপার" | "অলরাউন্ডার" | "বোলার";

export interface Player {
  id: string;
  name: string;
  role: Role;
  bat: number;
  bowl: number;
}

export interface Team {
  id: string;
  name: string;
  short: string;
  color: string;
  players: Player[];
}

export interface SquadChoice {
  myTeam: Team;
  opponent: Team;
  lineup: Player[];
  captainId: string;
}

export type TeamPool = "club" | "country";

const CLUB_TEAMS: [string, string, string][] = [
  ["ঢাকা ডায়নামোস", "DD", "#2f7bf6"],
  ["চট্টগ্রাম সি কিংস", "CSK", "#e0483e"],
  ["সিলেট টাইগার্স", "ST", "#f2b632"],
  ["রাজশাহী রয়্যালস", "RR", "#8d4fe0"],
  ["মুম্বাই মেরিনার্স", "MM", "#1fb5a6"],
  ["কলকাতা নাইটস", "KN", "#6b3fa0"],
];

const COUNTRY_TEAMS: [string, string, string][] = [
  ["বাংলাদেশ", "BAN", "#0f8a4b"],
  ["ভারত", "IND", "#2f7bf6"],
  ["পাকিস্তান", "PAK", "#1b6b3a"],
  ["অস্ট্রেলিয়া", "AUS", "#f2b632"],
  ["ইংল্যান্ড", "ENG", "#1d3f8f"],
  ["নিউজিল্যান্ড", "NZ", "#222222"],
];

const FIRST = ["রাফি", "তানভীর", "সাকিব", "আরিফ", "নাফিস", "জুবায়ের", "ইমন", "শাওন", "রনি", "মাহিন", "সাদিক", "ফাহিম", "আকাশ", "রিয়াদ", "তামিম", "নাঈম", "সোহান", "রুবেল", "মেহেদি", "শফিক", "অনিক", "জাহিদ", "পারভেজ", "হাসিব"];
const LAST = ["হোসেন", "রহমান", "ইসলাম", "আহমেদ", "চৌধুরী", "খান", "সরকার", "মিয়া", "হক", "কবির", "আলম", "উদ্দিন"];

const ROLES: Role[] = [
  "ব্যাটসম্যান", "ব্যাটসম্যান", "ব্যাটসম্যান", "ব্যাটসম্যান", "ব্যাটসম্যান", "ব্যাটসম্যান",
  "উইকেটকিপার", "উইকেটকিপার",
  "অলরাউন্ডার", "অলরাউন্ডার", "অলরাউন্ডার",
  "বোলার", "বোলার", "বোলার", "বোলার",
];

function makeTeam(index: number, [name, short, color]: [string, string, string], pool: TeamPool): Team {
  const players = ROLES.map((role, i) => {
    const seed = index * 37 + i * 11 + (pool === "country" ? 5 : 0);
    const bat = role === "বোলার" ? 35 + (seed % 20) : 60 + (seed % 35);
    const bowl = role === "ব্যাটসম্যান" || role === "উইকেটকিপার" ? 15 + (seed % 20) : 60 + ((seed * 3) % 35);
    return {
      id: `${pool}-${index}-${i}`,
      name: `${FIRST[(index * 5 + i * 7) % FIRST.length]} ${LAST[(index * 3 + i) % LAST.length]}`,
      role,
      bat,
      bowl,
    };
  });
  return { id: `${pool}-${index}`, name, short, color, players };
}

export function getTeams(pool: TeamPool): Team[] {
  const source = pool === "country" ? COUNTRY_TEAMS : CLUB_TEAMS;
  return source.map((team, index) => makeTeam(index, team, pool));
}

const ROLE_ORDER: Record<Role, number> = { ব্যাটসম্যান: 0, উইকেটকিপার: 1, অলরাউন্ডার: 2, বোলার: 3 };

/** সেরা একাদশ: ৫ ব্যাটসম্যান, ১ কিপার, ২ অলরাউন্ডার, ৩ বোলার */
export function bestEleven(team: Team): Player[] {
  const pick = (role: Role, count: number, key: "bat" | "bowl") =>
    team.players.filter((p) => p.role === role).sort((a, b) => b[key] - a[key]).slice(0, count);
  return [
    ...pick("ব্যাটসম্যান", 5, "bat"),
    ...pick("উইকেটকিপার", 1, "bat"),
    ...pick("অলরাউন্ডার", 2, "bat"),
    ...pick("বোলার", 3, "bowl"),
  ];
}

const bn = (value: number) =>
  String(value).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)] ?? d);

export function SquadSelect({
  pool,
  onConfirm,
  onBack,
}: {
  pool: TeamPool;
  onConfirm: (choice: SquadChoice) => void;
  onBack: () => void;
}) {
  const teams = useMemo(() => getTeams(pool), [pool]);
  const [myTeam, setMyTeam] = useState<Team | null>(null);
  const [opponent, setOpponent] = useState<Team | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [captainId, setCaptainId] = useState("");

  function chooseMyTeam(team: Team) {
    setMyTeam(team);
    const xi = bestEleven(team).map((p) => p.id);
    setPicked(xi);
    setCaptainId(xi[0] ?? "");
    setOpponent(null);
  }

  function toggle(id: string) {
    setPicked((list) => {
      if (list.includes(id)) {
        if (captainId === id) setCaptainId("");
        return list.filter((x) => x !== id);
      }
      return list.length >= 11 ? list : [...list, id];
    });
  }

  // ধাপ ক: নিজের দল ও প্রতিপক্ষ
  if (!myTeam || !opponent) {
    const choosing = !myTeam ? "আপনার দল বেছে নিন" : "প্রতিপক্ষ বেছে নিন";
    return (
      <section className="lobby-panel">
        <button type="button" className="lobby-back" onClick={myTeam ? () => setMyTeam(null) : onBack}>
          ← ফিরে যান
        </button>
        <h2>{choosing}</h2>
        <div className="squad-teams">
          {teams.map((team) => {
            const disabled = myTeam?.id === team.id;
            return (
              <button
                key={team.id}
                type="button"
                className="squad-team"
                disabled={disabled}
                onClick={() => (myTeam ? setOpponent(team) : chooseMyTeam(team))}
              >
                <span className="squad-team__badge" style={{ background: team.color }}>
                  {team.short}
                </span>
                <span>{team.name}</span>
                {disabled && <span className="squad-team__mine">আপনার দল</span>}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  // ধাপ খ: একাদশ বাছাই
  const selected = picked
    .map((id) => myTeam.players.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const keepers = selected.filter((p) => p.role === "উইকেটকিপার").length;
  const bowlers = selected.filter((p) => p.role === "বোলার" || p.role === "অলরাউন্ডার").length;
  const problems = [
    selected.length !== 11 && `১১ জন খেলোয়াড় লাগবে (এখন ${bn(selected.length)} জন)`,
    keepers < 1 && "অন্তত ১ জন উইকেটকিপার লাগবে",
    bowlers < 5 && "অন্তত ৫ জন বোলার/অলরাউন্ডার লাগবে",
    !captainId && "একজন অধিনায়ক বেছে নিন",
  ].filter(Boolean) as string[];
  const sorted = [...myTeam.players].sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);

  return (
    <section className="lobby-panel">
      <button type="button" className="lobby-back" onClick={() => setOpponent(null)}>
        ← দল বদলান
      </button>
      <h2>
        {myTeam.name} <span className="squad-vs">বনাম</span> {opponent.name}
      </h2>
      <p className="squad-hint">
        ট্যাপ করে একাদশ বাছুন। যে ক্রমে বাছবেন, সেই ক্রমেই ব্যাটিংয়ে নামবে। ©-তে চাপ দিলে অধিনায়ক।
      </p>
      <div className="squad-count">একাদশ: {bn(selected.length)}/১১</div>

      <div className="squad-list">
        {sorted.map((p) => {
          const order = picked.indexOf(p.id);
          const on = order >= 0;
          return (
            <div key={p.id} className={`squad-row${on ? " is-on" : ""}`}>
              <button type="button" className="squad-row__main" onClick={() => toggle(p.id)}>
                <span className="squad-row__order">{on ? bn(order + 1) : "+"}</span>
                <span className="squad-row__name">
                  {p.name}
                  <small>
                    {p.role} · ব্যাট {bn(p.bat)} · বল {bn(p.bowl)}
                  </small>
                </span>
              </button>
              {on && (
                <button
                  type="button"
                  className={`squad-row__cap${captainId === p.id ? " is-cap" : ""}`}
                  aria-label="অধিনায়ক"
                  onClick={() => setCaptainId(p.id)}
                >
                  ©
                </button>
              )}
            </div>
          );
        })}
      </div>

      {problems.length > 0 && <p className="squad-problem">{problems[0]}</p>}
      <button
        type="button"
        className="lobby-play"
        disabled={problems.length > 0}
        onClick={() => onConfirm({ myTeam, opponent, lineup: selected, captainId })}
      >
        মাঠে নামুন 🏏
      </button>
    </section>
  );
}

export const SQUAD_CSS = `
.squad-teams { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
.squad-team {
  display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 10px;
  cursor: pointer; color: inherit; font: inherit; font-weight: 800; font-size: 14px; text-align: center;
  border: 1px solid var(--l-line); border-radius: 16px; background: oklch(0.17 0.035 158);
}
.squad-team:hover:not(:disabled) { border-color: var(--l-gold); }
.squad-team:disabled { opacity: .45; cursor: default; }
.squad-team__badge {
  display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%;
  color: #fff; font-size: 13px; font-weight: 800; border: 2px solid oklch(1 0 0 / 35%);
}
.squad-team__mine { color: var(--l-gold); font-size: 11px; }
.squad-vs { color: var(--l-gold); font-size: 15px; }
.squad-hint { margin: -6px 0 10px; color: var(--l-muted); font-size: 13px; line-height: 1.5; }
.squad-count { margin-bottom: 10px; color: var(--l-gold); font-weight: 800; }
.squad-list { display: grid; gap: 8px; max-height: 52svh; overflow-y: auto; padding-right: 2px; }
.squad-row { display: flex; gap: 6px; }
.squad-row__main {
  flex: 1; display: flex; align-items: center; gap: 12px; min-height: 54px; padding: 6px 12px;
  cursor: pointer; text-align: left; color: inherit; font: inherit;
  border: 1px solid var(--l-line); border-radius: 12px; background: oklch(0.17 0.035 158);
}
.squad-row.is-on .squad-row__main { border-color: var(--l-gold); background: oklch(0.25 0.05 150); }
.squad-row__order {
  display: grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 50%;
  font-weight: 800; border: 1px solid var(--l-line);
}
.squad-row.is-on .squad-row__order { color: oklch(0.18 0.04 152); background: var(--l-gold); border-color: var(--l-gold); }
.squad-row__name { display: flex; flex-direction: column; font-weight: 700; font-size: 14.5px; }
.squad-row__name small { color: var(--l-muted); font-weight: 500; font-size: 12px; }
.squad-row__cap {
  flex: none; width: 54px; cursor: pointer; color: var(--l-muted); font: inherit; font-size: 20px; font-weight: 800;
  border: 1px solid var(--l-line); border-radius: 12px; background: transparent;
}
.squad-row__cap.is-cap { color: oklch(0.18 0.04 152); background: var(--l-gold); border-color: var(--l-gold); }
.squad-problem { margin: 12px 0 0; color: oklch(0.8 0.13 40); font-size: 13px; font-weight: 700; }
.lobby-play:disabled { opacity: .45; cursor: not-allowed; }
`;
