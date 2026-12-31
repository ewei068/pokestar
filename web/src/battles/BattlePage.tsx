import { useEffect } from "react";
import type { ToastNotice } from "../components/ToastFeed";
import { BattleScreen } from "./BattleScreen";
import { useBattleAudio } from "./audio/useBattleAudio";
import { useBattleMusic } from "./audio/useBattleMusic";
import type { BattleCatalog } from "./types";
import { useBattleSession } from "./useBattleSession";

export const BattlePage = ({ battleId, catalog, onCompletion }: {
  battleId: string; catalog: BattleCatalog; onCompletion: (notices: readonly ToastNotice[]) => void;
}) => {
  const session = useBattleSession(battleId, catalog, onCompletion);
  const audio = useBattleAudio();
  const musicThemeId = session.battle
    ? session.battle.presentation?.musicThemeId ?? null
    : undefined;
  const music = useBattleMusic(battleId, musicThemeId);
  const speciesKey = [...new Set(Object.values(session.battle?.view.pokemon ?? {})
    .map(pokemon => pokemon.speciesId))].sort().join(",");
  useEffect(() => {
    audio.setBattleSpecies(speciesKey ? speciesKey.split(",") : []);
  }, [speciesKey, audio.setBattleSpecies]);
  useEffect(() => {
    if (!session.playing || session.waitingForArt) return;
    // StrictMode's effect probe cancels this timer before it can duplicate a cue.
    const timer = window.setTimeout(() => audio.playFrame(session.playing!, catalog, session.reducedMotion), 0);
    const ultimate = session.playing.stage === "ultimate";
    return () => {
      window.clearTimeout(timer);
      if (ultimate) audio.stopAll();
    };
  }, [session.playing?.id, session.waitingForArt, session.reducedMotion, catalog, audio.playFrame, audio.stopAll]);
  return <BattleScreen catalog={catalog} session={session} audio={audio} music={music}
    tutorialKey="pokestar:battle-tutorial:seen" />;
};
