import { useCallback, useEffect, useRef, useState } from 'react';

export function useRecallIntegrity() {
  const [showNotice, setShowNotice] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const reportBlocked = useCallback(() => {
    clearTimeout(timer.current);
    setShowNotice(true);
    timer.current = setTimeout(() => setShowNotice(false), 4500);
  }, []);

  return { reportBlocked, showNotice };
}
