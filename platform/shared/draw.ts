import { check } from "./scoring";
export type Fixture = {
  round: number;
  players: string[];
  winner?: string;
  match?: string;
  at?: string;
  stage: "League" | "Knockout";
};
export function league(players: string[], meetings: number): Fixture[] {
  check(
    players.length >= 2 &&
      new Set(players).size === players.length &&
      [1, 2, 3, 4].includes(meetings),
  );
  const wheel = [...players],
    out: Fixture[] = [];
  if (wheel.length % 2) wheel.push("");
  for (let round = 1; round <= meetings * (wheel.length - 1); round++) {
    for (let i = 0; i < wheel.length / 2; i++) {
      const pair = [wheel[i], wheel[wheel.length - 1 - i]];
      if (pair.every(Boolean))
        out.push({ round, players: pair, stage: "League" });
    }
    wheel.splice(1, 0, wheel.pop()!);
  }
  return out;
}
export function knockout(seeds: string[], round = 1): Fixture[] {
  check(seeds.length >= 2 && new Set(seeds).size === seeds.length);
  let order = [0, 1];
  while (order.length < seeds.length) {
    const n = order.length * 2;
    order = order.flatMap((i) => [i, n - 1 - i]);
  }
  const out: Fixture[] = [];
  for (let i = 0; i < order.length; i += 2) {
    const players = order
      .slice(i, i + 2)
      .map((j) => seeds[j])
      .filter(Boolean);
    out.push({
      players,
      round,
      stage: "Knockout",
      ...(players.length === 1 ? { winner: players[0] } : {}),
    });
  }
  return out;
}
export function standings(
  players: string[],
  fixtures: Fixture[],
  ratings: Record<string, number>,
  win = 3,
  loss = 0,
) {
  return players
    .map((name) => {
      const games = fixtures.filter(
        (f) => f.stage === "League" && f.winner && f.players.includes(name),
      );
      const wins = games.filter((f) => f.winner === name).length,
        losses = games.length - wins;
      return {
        name,
        wins,
        losses,
        points: win * wins + loss * losses,
        rating: ratings[name] ?? 0,
      };
    })
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        b.rating - a.rating ||
        a.name.localeCompare(b.name),
    );
}
export function progress(
  fixtures: Fixture[],
  table: ReturnType<typeof standings>,
  playoffs: number,
) {
  if (!fixtures.length || fixtures.some((f) => !f.winner)) return;
  const last = fixtures[fixtures.length - 1];
  if (last.stage === "League") {
    if (!playoffs) return table[0].name;
    check(playoffs <= table.length);
    fixtures.push(...knockout(table.slice(0, playoffs).map((x) => x.name)));
  } else {
    const winners = fixtures
      .filter((f) => f.stage === "Knockout" && f.round === last.round)
      .map((f) => f.winner!);
    if (winners.length === 1) return winners[0];
    fixtures.push(...knockoutAdjacent(winners, last.round + 1));
  }
}
function knockoutAdjacent(players: string[], round: number) {
  const result: Fixture[] = [];
  for (let i = 0; i < players.length; i += 2)
    result.push({ players: players.slice(i, i + 2), stage: "Knockout", round });
  return result;
}
// '+' cannot occur inside an account handle. Entries keep their order through the draw.
export function entrants(players: string[], doubles: boolean) {
  if (!doubles) return [...players];
  check(players.length % 2 === 0, "Doubles needs complete pairs");
  return players
    .filter((_, i) => i % 2 === 0)
    .map((_, i) => players.slice(i * 2, i * 2 + 2).join("+"));
}
export const lineup = (entries: string[]) =>
  entries.flatMap((n) => n.split("+"));
