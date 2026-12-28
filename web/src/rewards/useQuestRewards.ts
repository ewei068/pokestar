import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../http";
import { usePlayer } from "../player/PlayerProvider";
import type { GiftClaim, QuestClaim, QuestReceipt, QuestTarget, TutorialClaim } from "./types";
import type { ToastNotice } from "../components/ToastFeed";

const errors: Record<string, string> = {
  quest_changed: "Quest progress changed. Check the updated rewards.",
  quest_id_conflict: "This request belongs to another claim. Check your reward progress.",
  tutorial_changed: "Tutorial progress changed. Check the updated lesson.",
  tutorial_claimed: "This tutorial reward has already been claimed.",
  tutorial_id_conflict: "This request belongs to another lesson. Check your reward progress.",
  invalid_tutorial_claim: "This tutorial reward is unavailable.",
  invalid_quest_claim: "This quest reward is unavailable.",
  gift_claimed: "This reward has already been claimed.",
  gift_changed: "Your rewards changed. Check the updated gifts.",
  gift_id_conflict: "This request belongs to another gift. Check your rewards.",
  invalid_gift_claim: "This gift is unavailable.",
};

type RewardCommand = QuestClaim | TutorialClaim | GiftClaim;

function readPending<Command extends RewardCommand>(key: string): Command | null {
  try {
    const command = JSON.parse(sessionStorage.getItem(key) || "null") as Command | null;
    return typeof command?.requestId === "string" ? command : null;
  } catch {
    return null;
  }
}

function rememberClaim(key: string, command: RewardCommand | null) {
  try {
    if (command) sessionStorage.setItem(key, JSON.stringify(command));
    else sessionStorage.removeItem(key);
  } catch { /* The mounted account still keeps pending claims in memory. */ }
}

/** Stay mounted across page changes so the badge, pending claim, and receipt follow the player. */
export function useQuestRewards(enabled: boolean, enqueue: (notices: readonly ToastNotice[]) => void) {
  const player = usePlayer();
  const catalog = useQuery({ ...player.quests(), enabled });
  const gifts = catalog.data?.gifts;
  const giftClaims = useRewardClaim(enabled, `pokestar:gift-claim:${player.userId}`, enqueue,
    (kind: GiftClaim["kind"]) => gifts && catalog.data && {
      kind, requestId: crypto.randomUUID(), day: catalog.data.day,
      levels: kind === "levels" ? gifts.levels.available : [], celebi: gifts.daily.celebi,
    }, command => player.claimGift(command), catalog.refetch);
  return {
    catalog,
    giftClaims,
    giftsAvailable: Boolean(giftClaims.pending || (gifts && (!gifts.daily.claimed || gifts.levels.available.length))),
    ...useRewardClaim(enabled, `pokestar:quest-claim:${player.userId}`, enqueue,
      (target: QuestTarget | null) => catalog.data && { target, requestId: crypto.randomUUID(),
        day: catalog.data.day, revision: catalog.data.revision },
      command => player.claimQuests(command), catalog.refetch),
    tutorial: useRewardClaim(enabled, `pokestar:tutorial-claim:${player.userId}`, enqueue,
      (stage: string) => ({ stage, requestId: crypto.randomUUID() }),
      command => player.claimTutorial(command), catalog.refetch),
  };
}

function useRewardClaim<Target, Command extends RewardCommand>(
  enabled: boolean, storageKey: string, enqueue: (notices: readonly ToastNotice[]) => void,
  createCommand: (target: Target) => Command | undefined,
  submit: (command: Command) => Promise<QuestReceipt>, refresh: () => Promise<unknown>,
) {
  const [pending, setPending] = useState(() => readPending<Command>(storageKey));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const locked = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function claim(target: Target) {
    if (!enabled || locked.current) return;
    const command = pending ?? createCommand(target);
    if (!command) return;
    locked.current = true;
    setBusy(true);
    setMessage("");
    rememberClaim(storageKey, command);
    setPending(command);
    try {
      const saved = await submit(command);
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
        await refresh();
        if (mounted.current) setMessage(errors[code]);
      } else {
        setMessage("Couldn't confirm the claim. Check the result before claiming again.");
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return { pending, busy, message, claim };
}
