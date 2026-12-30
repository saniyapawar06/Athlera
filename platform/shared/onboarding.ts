import type { Sport } from "./scoring";
export const calibrationMatches = 3;
export const levels = [
  "Beginner",
  "Recreational",
  "Intermediate",
  "Advanced",
  "Competitive",
  "Elite Amateur",
] as const;
export const providers: Record<Sport, string[]> = {
  Squash: [
    "World Squash Federation",
    "England Squash",
    "SquashLevels",
    "US Squash",
  ],
  Padel: ["FIP", "Playtomic", "MatchPadel"],
  Tennis: ["UTR", "ITF", "USTA / NTRP", "LTA"],
  Badminton: ["BWF", "Badminton England", "USAB"],
  Pickleball: ["DUPR", "UTR-P", "USAP"],
  "Table Tennis": ["ITTF", "USATT", "Table Tennis England"],
};
