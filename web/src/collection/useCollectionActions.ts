import { useEffect, useRef, useState } from "react";
import { useIsMutating, useMutation } from "@tanstack/react-query";
import { ApiError } from "../http";
import { usePlayer } from "../player/PlayerProvider";
import type { PokemonSummary, ReleaseCommand } from "../player/types";

function pendingRelease(key: string): ReleaseCommand | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (typeof value?.requestId === "string" && Array.isArray(value.items) && value.items.length &&
        value.items.every((item: ReleaseCommand["items"][number]) =>
          typeof item?.id === "string" && typeof item.version === "string")) return value;
  } catch { /* A server-side pending release is still recoverable. */ }
  return null;
}

export function useCollectionActions(serverPending: ReleaseCommand | undefined, onReleased: (ids: string[]) => void) {
  const player = usePlayer();
  const key = `pokestar:release:${player.userId}`;
  const [saved, setSaved] = useState(() => pendingRelease(key));
  const [notice, setNotice] = useState("");
  const [review, setReview] = useState<{ ids: string[]; batch: boolean } | null>(null);
  const mounted = useRef(true);
  const active = useRef(false);
  const mutationKey = [...player.prefix, "collection-write"];
  const busy = useIsMutating({ mutationKey }) > 0;
  const release = useMutation({ mutationKey, mutationFn: (command: ReleaseCommand) => player.releasePokemon(command) });
  const change = useMutation({ mutationKey, mutationFn: (pokemon: PokemonSummary) =>
    player.setPokemonLock(pokemon.id, Boolean(pokemon.locked)) });
  const pending = saved ?? serverPending;

  useEffect(() => {
    mounted.current = true;
    const sync = () => { if (!active.current) setSaved(pendingRelease(key)); };
    window.addEventListener("storage", sync);
    return () => {
      mounted.current = false;
      window.removeEventListener("storage", sync);
    };
  }, [key]);

  async function lock(pokemon: PokemonSummary) {
    if (busy || active.current || pending) return;
    active.current = true;
    setNotice("");
    try {
      const locked = await change.mutateAsync(pokemon);
      if (mounted.current) setNotice(`${pokemon.name} ${locked ? "locked" : "unlocked"}.`);
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof ApiError && error.code === "pokemon_not_found") setNotice("This Pokémon is no longer in your collection.");
      else if (error instanceof ApiError && error.code === "lock_changed") setNotice("The lock changed elsewhere. Check the refreshed Pokémon.");
      else setNotice("Couldn’t confirm the lock. Check the refreshed Pokémon before trying again.");
    } finally {
      active.current = false;
    }
  }

  async function submit(command: ReleaseCommand): Promise<"changed" | "failed" | "closed"> {
    if (busy || active.current) return "failed";
    const existing = pendingRelease(key) ?? pending;
    if (existing && existing.requestId !== command.requestId) {
      setSaved(existing);
      setReview(null);
      return "closed";
    }
    try { localStorage.setItem(key, JSON.stringify(command)); }
    catch {
      if (!existing) {
        setReview(null);
        setNotice("Allow browser storage to keep your release recoverable.");
        return "closed";
      }
    }
    active.current = true;
    setSaved(command);
    setNotice("");
    const clear = () => {
      if (pendingRelease(key)?.requestId === command.requestId) {
        try { localStorage.removeItem(key); } catch { /* The saved request can still be checked safely. */ }
      }
      if (mounted.current) setSaved(pendingRelease(key));
    };
    try {
      const receipt = await release.mutateAsync(command);
      clear();
      if (mounted.current) {
        setReview(null);
        onReleased(receipt.ids);
        setNotice(`Released ${receipt.ids.length} Pokémon. +₽${receipt.money.toLocaleString("en-US")}`);
      }
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "";
      if (["release_changed", "release_id_conflict", "invalid_release"].includes(code)) {
        clear();
        if (mounted.current && review) return code === "release_changed" ? "changed" : "failed";
        if (mounted.current) setNotice("This release couldn’t be completed. Review your collection again.");
      } else if (mounted.current) {
        setReview(null);
        setNotice("Couldn’t confirm the release. Check the result before trying again.");
      }
    } finally {
      active.current = false;
    }
    return "closed";
  }
  return { notice, busy, pending, review, setReview, lock, submit };
}
