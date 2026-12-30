import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { advance, type Rally } from "../shared/scoring";
import { api } from "./core";
import type { Local } from "./play";
type Pending = { op: "score"; id: string; revision: number; rally: Rally };
type Buffer = { base: Local; items: Pending[] };
function projected(buffer: Buffer) {
  const m = { ...buffer.base };
  for (const item of buffer.items) {
    m.board = advance(m.rules, m.board, item.rally);
    m.revision++;
  }
  if (m.board.winner >= 0) m.state = "Review";
  return m;
}
// Persist before sending. A lost response retries the same command with the
// original revision. Never rebase a rally on a different scorer's scorecard.
export function usePending(
  server: Local,
  user: string,
  update: (m: Local) => void,
) {
  const key = "score-v1:" + user + ":" + server._id;
  const queue = useRef<Buffer>({ base: server, items: [] });
  const [preview, show] = useState<Local>(),
    [message, notify] = useState(""),
    [ready, enable] = useState(false);
  const writing = useRef(Promise.resolve()),
    sending = useRef(false),
    mounted = useRef(true);
  const save = () => {
    const data = queue.current.items.length
      ? JSON.stringify(queue.current)
      : null;
    writing.current = writing.current
      .catch(() => {})
      .then(() =>
        data ? AsyncStorage.setItem(key, data) : AsyncStorage.removeItem(key),
      );
    return writing.current;
  };
  async function flush() {
    if (sending.current || !queue.current.items.length) return;
    sending.current = true;
    try {
      while (queue.current.items.length && mounted.current) {
        await save();
        const item = queue.current.items[0];
        const result = await api<Local>("matches/" + server._id, item);
        queue.current.items.shift();
        queue.current.base = result;
        await save();
        if (!mounted.current) return;
        update(result);
        if (
          queue.current.items.length &&
          result.revision !== item.revision + 1
        ) {
          notify("Score conflict. Local rallies retained for review.");
          return;
        }
        if (!queue.current.items.length) {
          show(undefined);
          notify("");
        }
      }
    } catch (e) {
      if (mounted.current)
        notify((e as Error).message + " · Local rallies pending");
    } finally {
      sending.current = false;
    }
  }
  useEffect(() => {
    mounted.current = true;
    if (server._id.startsWith("guest") || server.scorer !== user) {
      enable(true);
      return;
    }
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!mounted.current) return;
        if (raw) {
          queue.current = JSON.parse(raw);
          show(projected(queue.current));
          void flush();
        }
        enable(true);
      })
      .catch(() => notify("Cannot read the saved score queue."));
    const timer = setInterval(() => void flush(), 3000);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [key, server.scorer]);
  function append(rally: Rally) {
    if (!ready || !mounted.current) return;
    const q = queue.current;
    if (!q.items.length) q.base = server;
    const item: Pending = {
      op: "score",
      rally,
      revision: q.base.revision + q.items.length,
      id: randomUUID(),
    };
    const next = { base: q.base, items: [...q.items, item] };
    try {
      const m = projected(next);
      queue.current.items.push(item);
      show(m);
      void save().catch(() =>
        notify("Storage unavailable · keep this screen open"),
      );
      void flush();
    } catch (e) {
      notify((e as Error).message);
    }
  }
  return { preview, append, message, ready, count: queue.current.items.length };
}
