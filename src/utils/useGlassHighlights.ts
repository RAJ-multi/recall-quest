import { useEffect, useRef } from 'react';

const GLASS_CONTROLS = '.settings-segmented-btn, .settings-toggle, .sidebar__nav-link, '
  + '.arena-mode-card, .btn, .dashboard-header__action-btn';

export function useGlassHighlights(enabled: boolean, reducedMotion: boolean) {
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shell = shellRef.current;
    const motion = window.matchMedia?.('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
    if (!shell || !enabled || reducedMotion || !motion) return;

    let hovered: HTMLElement | null = null;
    let frame = 0;

    function clearHighlight() {
      cancelAnimationFrame(frame);
      frame = 0;
      hovered?.style.removeProperty('--glass-pointer-x');
      hovered?.style.removeProperty('--glass-pointer-y');
      hovered = null;
    }

    function followPointer(event: PointerEvent) {
      if (!motion?.matches || event.pointerType === 'touch' || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLElement>(GLASS_CONTROLS);
      if (control !== hovered) clearHighlight();
      if (!control || control.matches(':disabled')) return;

      hovered = control;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = control.getBoundingClientRect();
        control.style.setProperty('--glass-pointer-x', `${event.clientX - bounds.left}px`);
        control.style.setProperty('--glass-pointer-y', `${event.clientY - bounds.top}px`);
      });
    }

    shell.addEventListener('pointermove', followPointer, { passive: true });
    shell.addEventListener('pointerleave', clearHighlight);
    motion.addEventListener('change', clearHighlight);
    return () => {
      shell.removeEventListener('pointermove', followPointer);
      shell.removeEventListener('pointerleave', clearHighlight);
      motion.removeEventListener('change', clearHighlight);
      clearHighlight();
    };
  }, [enabled, reducedMotion]);

  return shellRef;
}
