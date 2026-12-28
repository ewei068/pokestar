import { useEffect, useState } from "react";

/** Refresh once at the server's deadline. The next catalog determines eligibility. */
export function useDailyReset(resetAt: number | undefined, refresh: () => unknown) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!resetAt) return;
    const deadline = resetAt;
    let timer: number;
    function tick() {
      const current = Date.now();
      setNow(current);
      const remaining = deadline - current;
      if (remaining <= 0) void refresh();
      else timer = window.setTimeout(tick, remaining % 60000 || 60000);
    }
    tick();
    return () => window.clearTimeout(timer);
  }, [resetAt, refresh]);

  if (!resetAt) return "";
  const minutes = Math.ceil((resetAt - now) / 60000);
  if (minutes <= 0) return "Refreshing…";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const duration = [hours && `${hours}h`, remainder && `${remainder}m`].filter(Boolean).join(" ");
  return `Resets in ${duration}`;
}
