import { useState, useEffect } from 'react';

/**
 * Periodically updates current time to refresh countdowns accurately.
 * Defaults to once every 60 seconds.
 */
export function useCurrentTime(intervalMs: number = 60000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
}

