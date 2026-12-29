import type { Sport } from "./scoring";
export type Post = {
  _id: string;
  author: string;
  sport: Sport;
  city: string;
  text: string;
  expires: number;
  likes: string[];
};
export type RequestRow = {
  _id: string;
  from: string;
  to: string;
  post: string;
  status: "Waiting" | "Accepted" | "Declined" | "Cancelled";
};
export type Note = { author: string; body: string; at: number; thread: string };
export type Community = {
  posts: Post[];
  requests: RequestRow[];
  comments: Note[];
  following: string[];
  blocked: string[];
};
