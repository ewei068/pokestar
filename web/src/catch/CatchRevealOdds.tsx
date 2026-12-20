import { useEffect, useState } from "react";

const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const iv = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const formatCatchIv = (percent: number) => `IV ${iv.format(percent)}%`;
export const formatCatchOdds = (denominator: number) =>
  `1 in ${(denominator < 10 ? decimal : whole).format(denominator)}`;

export function CatchRevealOdds({ denominator, animate, started, onDone }: {
  denominator: number; animate: boolean; started: boolean; onDone: (finished: boolean) => void;
}) {
  const [value, setValue] = useState(1);
  useEffect(() => {
    if (!animate || !started) return;
    const start = performance.now();
    let frame: number;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 950);
      const eased = 1 - (1 - progress) ** 2;
      setValue(progress === 1 ? denominator : Math.exp(Math.log(denominator) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else onDone(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, denominator, started, onDone]);

  return <p className="catch-reveal-odds" aria-hidden="true">{formatCatchOdds(animate ? value : denominator)}</p>;
}
