import type { Rules, Board, Sport } from "./scoring";
import type { rating } from "./ratings";
import type { Fixture } from "./draw";
export type Skill = {
  value: number;
  peak: number;
  count: number;
  wins: number;
  run: number;
  best: number;
};
export type Profile = {
  claims?: { sport: Sport; provider: string; rating: number; status: string }[];
  _id: string;
  name: string;
  skills: Partial<Record<Sport, Skill>>;
  uas: number;
  percentiles: Partial<Record<Sport, number>>;
};
export type Match = {
  canUndo?: boolean;
  _id: string;
  owner: string;
  scorer: string;
  players: string[];
  origin: "Playing" | "Refereeing" | "Competition";
  rated: boolean;
  rules: Rules;
  board: Board;
  revision: number;
  confirmed: string[];
  state:
    | "Live"
    | "Review"
    | "Pending"
    | "Verified"
    | "Disputed"
    | "Unranked"
    | "Abandoned";
  created: string;
  invite?: string;
  expires?: number;
  watch?: string;
  competition?: string;
  impact?: ReturnType<typeof rating>;
};
export type Competition = {
  enrolled?: number;
  registrationClosed?: boolean;
  _id: string;
  title: string;
  owner: string;
  rules: Rules;
  format: "League" | "Tournament" | "Knockout";
  meetings: number;
  playoffs: number;
  players: string[];
  fixtures: Fixture[];
  rated: boolean;
  city: string;
  venue: string;
  capacity: number;
  invited: string[];
  champion?: string;
  ratings: Record<string, number>;
};
export type AlertRow = {
  setup?: Sport;
  _id: string;
  user: string;
  match: string;
  title: string;
  read: boolean;
  created: string;
};
export type Award = {
  title: string;
  user: string;
  sport: Sport;
  match: string;
  date: string;
};
