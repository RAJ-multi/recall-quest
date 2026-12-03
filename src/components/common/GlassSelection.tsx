import { useContext, useLayoutEffect, useRef } from 'react';
import { LocaleContext } from '../../i18n/localeContext.ts';

interface GlassSelectionProps {
  selection: string | number;
  as?: 'span' | 'li';
}

export function GlassSelection({ selection, as: Element = 'span' }: GlassSelectionProps) {
  const { language } = useContext(LocaleContext);
  const indicatorRef = useRef<HTMLElement>(null);
  const previousSelection = useRef(selection);
  const animation = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const indicator = indicatorRef.current;
    const track = indicator?.parentElement;
    if (!indicator || !track) return;

    const selected = track.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current="page"], [aria-checked="true"]');
    const changed = previousSelection.current !== selection;
    previousSelection.current = selection;

    function place(animate: boolean) {
      if (!indicator || !selected || !selected.offsetWidth || !selected.offsetHeight) {
        if (indicator) indicator.hidden = true;
        return;
      }

      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = selected;
      const bounds = {
        left: `${offsetLeft}px`,
        top: `${offsetTop}px`,
        width: `${offsetWidth}px`,
        height: `${offsetHeight}px`,
      };
      const motionAllowed = !document.documentElement.hasAttribute('data-reduced-motion')
        && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const from = animate && motionAllowed && !indicator.hidden && typeof indicator.animate === 'function'
        ? indicator.getBoundingClientRect()
        : null;

      if (!indicator.hidden && !animate && Object.entries(bounds).every(
        ([property, value]) => indicator.style.getPropertyValue(property) === value
      )) return;

      animation.current?.cancel();
      Object.assign(indicator.style, bounds);
      indicator.hidden = false;
      if (!from?.width || !from.height) return;

      const to = indicator.getBoundingClientRect();
      const x = from.left + (from.width - to.width) / 2 - to.left;
      const y = from.top + (from.height - to.height) / 2 - to.top;
      const horizontal = Math.abs(x) >= Math.abs(y);
      animation.current = indicator.animate([
        { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})` },
        {
          offset: 0.52,
          transform: `translate(${x * 0.18}px, ${y * 0.18}px) scale(${horizontal ? 1.055 : 0.96}, ${horizontal ? 0.93 : 1.055})`,
        },
        {
          offset: 0.82,
          transform: `translate(${x * -0.035}px, ${y * -0.035}px) scale(${horizontal ? 0.985 : 1.015}, ${horizontal ? 1.02 : 0.985})`,
        },
        { transform: 'none' },
      ], { duration: 350, easing: 'cubic-bezier(0.2, 0.75, 0.3, 1)' });
    }

    place(changed);
    // Direction changes can move equally sized options without firing ResizeObserver.
    const frame = requestAnimationFrame(() => place(false));
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => place(false));
    if (observer) {
      observer.observe(track);
      for (const option of track.querySelectorAll('button, [role="radio"]')) {
        observer.observe(option);
      }
    }
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [language, selection]);

  return (
    <Element
      ref={(element: HTMLElement | null) => { indicatorRef.current = element; }}
      className="glass-selection"
      aria-hidden="true"
      hidden
    />
  );
}
