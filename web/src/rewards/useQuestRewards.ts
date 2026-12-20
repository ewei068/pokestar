import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../http";
import { usePlayer } from "../player/PlayerProvider";
import type { QuestClaim, QuestTarget } from "./types";
import type { ToastNotice } from "../components/ToastFeed";

const errors: Record<string, string> = {
  quest_changed: "Quest progress changed. Check the updated rewards.",
  quest_id_conflict: "This request belongs to another claim. Check your reward progress.",
  invalid_quest_claim: "This quest reward is unavailable.",
};

function readPending(key: string): QuestClaim | null {
  try {
    const command = JSON.parse(sessionStorage.getItem(key) || "null") as QuestClaim | null;
    return typeof command?.requestId === "string" ? command : null;
  } catch {
    return null;
  }
}

function rememberClaim(key: string, command: QuestClaim | null) {
  try {
    if (command) sessionStorage.setItem(key, JSON.stringify(command));
    else sessionStorage.removeItem(key);
  } catch { /* The mounted account still keeps pending claims in memory. */ }
}

/** Stay mounted across page changes so the badge, pending claim, and receipt follow the player. */
export function useQuestRewards(enabled: boolean, enqueue: (notices: readonly ToastNotice[]) => void) {
  const player = usePlayer();
  const catalog = useQuery({ ...player.quests(), enabled });
  const storageKey = `pokestar:quest-claim:${player.userId}`;
  const [pending, setPending] = useState(() => readPending(storageKey));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function claim(target: QuestTarget | null) {
    if (!enabled || locked.current) return;
    const current = catalog.data;
    const command = pending ?? (current && {
      target, requestId: crypto.randomUUID(), day: current.day, revision: current.revision,
    });
    if (!command) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    rememberClaim(storageKey, command);
    setPending(command);
    try {
      const saved = await player.claimQuests(command);
      if (mounted.current) {
        rememberClaim(storageKey, null);
        setPending(null);
        enqueue([{ id: command.requestId, kind: "reward", title: "Rewards claimed", summary: saved.summary, rewards: saved.rewards }]);
      }
    } catch (error) {
      if (!mounted.current) return;
      const code = error instanceof ApiError ? error.code : "";
      if (Object.prototype.hasOwnProperty.call(errors, code)) {
        rememberClaim(storageKey, null);
        setPending(null);
        await catalog.refetch();
        if (mounted.current) setMessage(errors[code]);
      } else {
        setMessage("Couldn't confirm the claim. Check the result before claiming again.");
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return { catalog, pending, busy, message, claim };
}
