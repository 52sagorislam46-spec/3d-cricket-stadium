import { positionName, type BallEvent } from "./cricket";

// ===== ধাপ ৭: ধারাভাষ্য ও পূর্ণ স্কোরকার্ড =====

export interface BatterLine {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: string | null; // null = এখনো ক্রিজে বা নামেননি
  batted: boolean;
}

export interface BowlerLine {
  name: string;
  balls: number;
  runs: number;
  wickets: number;
  dots: number;
}

export interface CommentaryLine {
  over: string;
  text: string;
  kind: BallEvent["kind"] | "milestone" | "over";
}

export interface Scorecard {
  batters: BatterLine[];
  bowlers: BowlerLine[];
  striker: number;
  nonStriker: number;
  lines: CommentaryLine[];
  fours: number;
  sixes: number;
}

const pick = <T>(items: T[], seed: number): T => items[Math.abs(seed) % items.length] as T;

function fill(template: string, words: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => words[key] ?? "");
}

const TEMPLATES: Record<string, string[]> = {
  four: [
    "{bowler} থেকে {batter}, চার! {pos} দিয়ে বল সোজা বাউন্ডারিতে।",
    "দুর্দান্ত শট! {batter} {pos}-এর ফাঁক খুঁজে নিলেন — চার রান।",
    "চার! ফিল্ডার দৌড়েও ধরতে পারলেন না, বল দড়ি ছুঁয়ে ফেলল।",
  ],
  six: [
    "ছক্কা! {batter} বল পাঠিয়ে দিলেন গ্যালারিতে!",
    "বিশাল ছয়! {pos}-এর ওপর দিয়ে উড়ে গেল বল।",
    "কী মার! {bowler}-এর বল সোজা দর্শকদের মাঝে — ছয়!",
  ],
  caught: [
    "আউট! {batter} উঁচু করে মারলেন, {pos}-এ {fielder} দারুণ ক্যাচ নিলেন।",
    "ক্যাচ! {fielder} কোনো ভুল করলেন না, ফিরে যাচ্ছেন {batter}।",
    "বল আকাশে… আর {pos}-এ {fielder}-এর নিরাপদ হাতে! {bowler} উইকেট পেলেন।",
  ],
  bowled: [
    "বোল্ড! {bowler}-এর বল ভেঙে দিল {batter}-এর স্টাম্প।",
    "ক্লিন বোল্ড! স্টাম্প উড়ে গেল — দারুণ বল {bowler}-এর।",
    "ব্যাট আর প্যাডের ফাঁক গলে বল স্টাম্পে! {batter} আউট।",
  ],
  miss: [
    "{batter} বল ব্যাটে লাগাতে পারলেন না, সোজা কিপারের গ্লাভসে।",
    "ডট বল। {bowler} চাপ ধরে রাখছেন।",
    "অল্পের জন্য স্টাম্পের পাশ দিয়ে গেল! {batter} বেঁচে গেলেন।",
  ],
  defend: [
    "{batter} দেখেশুনে ডিফেন্স করলেন। কোনো রান নেই।",
    "সামনে এগিয়ে ব্যাট সোজা রেখে ঠেকালেন {batter}।",
  ],
  fielded: [
    "{batter} জোরে মারলেন, কিন্তু {pos}-এ {fielder} বল আটকে দিলেন।",
    "ভালো শট, তবে {fielder}-এর দারুণ ফিল্ডিং! ডট বল।",
  ],
  one: [
    "{batter} {pos}-এর দিকে ঠেলে দ্রুত এক রান নিলেন।",
    "এক রান। {pos} থেকে বল ফেরার আগেই ক্রিজ বদল।",
  ],
  two: [
    "দারুণ দৌড়! {pos} থেকে বল ফেরার আগেই দুই রান।",
    "দুই রান। {fielder} অনেক দৌড়ে বল থামালেন।",
  ],
  three: ["তিন রান! {fielder} বাউন্ডারির ঠিক আগে বল থামালেন।"],
};

function overText(ball: number) {
  return `${Math.floor((ball - 1) / 6)}.${((ball - 1) % 6) + 1}`;
}

function templateKey(event: BallEvent) {
  if (event.kind === "dot") {
    if (event.style === null) return "miss";
    return event.style === "defend" ? "defend" : "fielded";
  }
  if (event.kind === "runs") return event.runs === 1 ? "one" : event.runs === 2 ? "two" : "three";
  return event.kind;
}

/**
 * প্রতিটি বলের ঘটনা থেকে স্ট্রাইক বদল, ব্যাটিং ও বোলিং কার্ড আর ধারাভাষ্য তৈরি করে।
 * fielders = ফিল্ডিং দলের খেলোয়াড়দের নাম (ক্যাচের কৃতিত্ব দিতে)।
 */
export function buildScorecard(
  events: BallEvent[],
  lineup: string[],
  bowlers: string[],
  fielders: string[] = [],
): Scorecard {
  const names = lineup.length >= 2 ? lineup : ["ব্যাটসম্যান ১", "ব্যাটসম্যান ২", "ব্যাটসম্যান ৩"];
  const bowlNames = bowlers.length > 0 ? bowlers : ["বোলার"];
  const batters: BatterLine[] = names.map((name) => ({
    name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: null,
    batted: false,
  }));
  const bowlerMap = new Map<string, BowlerLine>();
  const lines: CommentaryLine[] = [];
  let striker = 0;
  let nonStriker = 1;
  let next = 2;
  let fours = 0;
  let sixes = 0;
  let overRuns = 0;
  let overWickets = 0;
  if (batters[0]) batters[0].batted = true;
  if (batters[1]) batters[1].batted = true;

  events.forEach((event, index) => {
    const ballNo = index + 1;
    const bowlerName = bowlNames[Math.floor(index / 6) % bowlNames.length] ?? "বোলার";
    const bowler = bowlerMap.get(bowlerName) ?? {
      name: bowlerName,
      balls: 0,
      runs: 0,
      wickets: 0,
      dots: 0,
    };
    bowlerMap.set(bowlerName, bowler);
    const batter = batters[striker];
    if (!batter) return;

    const fielderName =
      event.fielder >= 0 && fielders.length > 0
        ? (fielders[(event.fielder + 2) % fielders.length] ?? positionName(event.fielder))
        : positionName(event.fielder);
    const words = {
      batter: batter.name.replace(" (অধি.)", ""),
      bowler: bowlerName,
      pos: positionName(event.fielder),
      fielder: fielderName,
    };

    let text = fill(pick(TEMPLATES[templateKey(event)] ?? [""], ballNo * 7 + event.runs), words);
    if (event.dropped) text += ` (তার আগে ${words.pos}-এ ক্যাচ ফসকে গেছে!)`;

    const before = batter.runs;
    batter.balls += 1;
    batter.runs += event.runs;
    bowler.balls += 1;
    bowler.runs += event.runs;
    overRuns += event.runs;
    if (event.runs === 0) bowler.dots += 1;
    if (event.kind === "four") {
      batter.fours += 1;
      fours += 1;
    }
    if (event.kind === "six") {
      batter.sixes += 1;
      sixes += 1;
    }

    lines.push({ over: overText(ballNo), text, kind: event.kind });

    for (const mark of [50, 100]) {
      if (before < mark && batter.runs >= mark) {
        lines.push({
          over: overText(ballNo),
          text: `${words.batter}-এর ${mark === 50 ? "হাফ সেঞ্চুরি" : "সেঞ্চুরি"}! ${batter.balls} বলে ${batter.runs} রান — দর্শকদের তালি 👏`,
          kind: "milestone",
        });
      }
    }

    if (event.kind === "bowled" || event.kind === "caught") {
      bowler.wickets += 1;
      overWickets += 1;
      batter.out =
        event.kind === "bowled" ? `বো ${bowlerName}` : `ক ${fielderName} বো ${bowlerName}`;
      if (next < batters.length) {
        striker = next;
        next += 1;
        const incoming = batters[striker];
        if (incoming) incoming.batted = true;
      } else {
        striker = -1;
      }
    } else if (event.runs % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    if (ballNo % 6 === 0) {
      lines.push({
        over: `${ballNo / 6}`,
        text: `ওভার শেষ — ${bowlerName}-এর ওভারে ${overRuns} রান${overWickets ? `, ${overWickets} উইকেট` : ""}।`,
        kind: "over",
      });
      overRuns = 0;
      overWickets = 0;
      [striker, nonStriker] = [nonStriker, striker];
    }
    if (striker < 0) striker = nonStriker;
  });

  return {
    batters,
    bowlers: [...bowlerMap.values()],
    striker,
    nonStriker,
    lines,
    fours,
    sixes,
  };
}

export function oversOf(balls: number) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export function strikeRate(line: BatterLine) {
  return line.balls ? ((line.runs / line.balls) * 100).toFixed(0) : "0";
}

export function economy(line: BowlerLine) {
  return line.balls ? ((line.runs / line.balls) * 6).toFixed(1) : "0.0";
}
