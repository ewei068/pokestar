import { useCallback, useLayoutEffect, useRef, useState } from "react";

export type Step = "team" | "opponent" | "moves" | "inspect" | "target";

const seenWithoutStorage = new Set<string>();

export function useBattleTutorial(storageKey: string | undefined, turn: string | null) {
  const [step, setStep] = useState<Step | null>(null);
  const shown = useRef(false);
  useLayoutEffect(() => {
    setStep(null);
    if (!storageKey || !turn || seenWithoutStorage.has(storageKey)) return;
    try {
      if (localStorage.getItem(storageKey)) return;
    } catch { /* Storage may be disabled. */ }
    setStep("team");
  }, [storageKey, turn]);

  const markSeen = useCallback(() => {
    if (!storageKey || shown.current) return;
    shown.current = true;
    try { localStorage.setItem(storageKey, "1"); } catch { seenWithoutStorage.add(storageKey); }
  }, [storageKey]);
  return {
    step: turn ? step : null,
    markSeen,
    selectMove: (id: string | null) => { if (step) setStep(id ? "inspect" : "moves"); },
    inspectPokemon: () => { if (step === "inspect") setStep("target"); },
    end: () => setStep(null),
    next: () => setStep(step === "team" ? "opponent" : step === "opponent" ? "moves" : "target"),
  };
}

export function resetStudyTutorial(key: string) {
  seenWithoutStorage.delete(key);
  try { localStorage.removeItem(key); } catch { /* Replay also works without storage. */ }
}
