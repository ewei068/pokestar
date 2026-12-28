import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { SoundPlayer } from "../battles/audio/SoundPlayer";
import { soundConfig } from "../battles/audio/soundConfig";
import type { AudioSettings } from "./AudioSettings";

const cues = {
  select: { clip: soundConfig.select, delayMs: 0, maxSeconds: 0.23 },
  reward: { clip: soundConfig.reward, delayMs: 0, maxSeconds: 2.65 },
  levelUp: { clip: soundConfig.levelUp, delayMs: 0, maxSeconds: 1.95 },
};

export function isMenuClick(target: EventTarget | null) {
  if (!(target instanceof Element)) return false;
  const control = target.closest("button, a[href], input, select, textarea, summary, [data-menu-control]");
  return !!control && !control.matches(":disabled, [readonly], [type=hidden]") &&
    !control.closest('[aria-disabled="true"], [inert], [data-silent-click]');
}

/** Keep menu and receipt cues independent of battle skips and route changes. */
export function useSiteSounds(settings: AudioSettings) {
  const player = useRef<SoundPlayer | null>(null);
  const volume = useRef(0);
  volume.current = settings.muted ? 0 : settings.sfxVolume;

  const playSound = useCallback(async (key: keyof typeof cues) => {
    const current = player.current;
    const canPlay = () => volume.current > 0 && document.visibilityState !== "hidden";
    if (!current || !canPlay()) return;
    try {
      if (!await current.unlock() || player.current !== current || !canPlay()) return;
      current.setVolume(volume.current);
      await current.play(cues[key], false);
    } catch { /* Unavailable audio must never prevent an interaction. */ }
  }, []);

  useLayoutEffect(() => {
    if (typeof AudioContext === "undefined") return;
    const sounds = new SoundPlayer();
    player.current = sounds;
    const click = (event: MouseEvent) => {
      if (isMenuClick(event.target)) void playSound("select");
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") sounds.stopAll();
    };
    document.addEventListener("click", click, true);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("visibilitychange", visibility);
      player.current = null;
      sounds.dispose();
    };
  }, [playSound]);

  useEffect(() => {
    player.current?.setVolume(volume.current);
    if (!volume.current) player.current?.stopAll();
  }, [settings.muted, settings.sfxVolume]);
  return playSound;
}
