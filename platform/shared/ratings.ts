import { sports, type Sport } from "./scoring";
export const policy: Record<Sport, number[]> = {
  Squash: [500, 1000, 2000],
  Badminton: [80, 200, 400],
  "Table Tennis": [100, 800, 1200],
  Tennis: [0.35, 1.5, 2.5],
  Padel: [0.35, 1.5, 2.5],
  Pickleball: [0.35, 1.5, 2.5],
};
export const digits = (s: Sport) => (policy[s][0] < 1 ? 2 : 0);
const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
const mean = (x: number[]) => sum(x) / Math.max(1, x.length);
export function percentile(n: number, x: number[]) {
  return x.length
    ? Math.max(
        0.01,
        Math.min(
          0.99,
          sum(x.map((v) => (v < n ? 1 : v === n ? 0.5 : 0))) / x.length,
        ),
      )
    : 0.5;
}
export const uas = (values: Partial<Record<Sport, number>>) =>
  Math.round(1000 * mean(sports.map((s) => values[s] ?? 0.5)));
export function rating(
  s: Sport,
  pop: number[],
  ratings: number[],
  winner: number,
  rows: number[][],
) {
  const avg = mean(pop),
    min = policy[s][0],
    sigma =
      (pop.length >= 30 && Math.sqrt(mean(pop.map((x) => (x - avg) ** 2)))) ||
      min / 2;
  const scale = Math.max(min, 2 * sigma),
    size = ratings.length / 2;
  const team = (i: number) => ratings.slice(i * size, (i + 1) * size);
  const gap = mean(team(winner)) - mean(team(1 - winner)),
    sd = Math.abs(gap) / sigma;
  const probability = 1 / (1 + 10 ** (-gap / scale));
  const wins = rows.filter((x) => x[winner] > x[1 - winner]).length;
  const dominance = (a: number, b: number) =>
    Math.max(0, (a - b) / (a + b || 1));
  const points = (i: number) => sum(rows.map((x) => x[i]));
  const margin = Math.min(
    1,
    0.55 * dominance(wins, rows.length - wins) +
      0.45 * dominance(points(winner), points(1 - winner)),
  );
  const multiplier =
    1 + 0.9 * margin * (probability > 0.95 && sd > 2.5 ? 0.35 : 1);
  const anomaly = probability < 0.03 && sd > 3.5 && margin < 0.08 ? 0.7 : 1;
  const units = 10 ** digits(s),
    raw = Math.max(
      1,
      Math.round(
        0.12 * scale * (1 - probability) * multiplier * anomaly * units,
      ),
    );
  const delta = Math.min(
    raw,
    Math.round(Math.min(...team(1 - winner)) * units),
  );
  const explanation = [
    probability < 0.35
      ? "Upset bonus"
      : probability > 0.75
        ? "Expected result"
        : "Even matchup",
    margin > 0.55
      ? "Dominant score"
      : margin > 0.25
        ? "Clear win"
        : "Close match",
  ].join(" · ");
  return {
    version: 1,
    sigma,
    scale,
    population: pop.length,
    probability,
    margin,
    multiplier,
    anomaly,
    floor: delta < raw,
    explanation,
    changes: ratings.map((before, i) => {
      const change = Math.floor(i / size) === winner ? delta : -delta;
      return {
        before,
        change: change / units,
        after: (Math.round(before * units) + change) / units,
      };
    }),
  };
}
