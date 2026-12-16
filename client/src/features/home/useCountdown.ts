import { useEffect, useState } from 'react';

/** End of the current week: next Sunday at 23:59:59 local time. */
export function endOfWeek(from = new Date()) {
  const end = new Date(from);
  const daysUntilSunday = (7 - end.getDay()) % 7;
  end.setDate(end.getDate() + daysUntilSunday);
  end.setHours(23, 59, 59, 999);
  return end;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

function diff(target: number): CountdownParts {
  const ms = Math.max(0, target - Date.now());
  return {
    days: Math.floor(ms / 86_400_000),
    hours: Math.floor((ms / 3_600_000) % 24),
    minutes: Math.floor((ms / 60_000) % 60),
    seconds: Math.floor((ms / 1000) % 60),
    done: ms === 0,
  };
}

export function useCountdown(target: Date) {
  const time = target.getTime();
  const [parts, setParts] = useState(() => diff(time));
  useEffect(() => {
    setParts(diff(time));
    const id = window.setInterval(() => setParts(diff(time)), 1000);
    return () => window.clearInterval(id);
  }, [time]);
  return parts;
}
