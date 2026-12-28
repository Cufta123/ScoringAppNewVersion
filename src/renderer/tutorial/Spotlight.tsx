import { useEffect, useState } from 'react';

/** Air between what is lit and its frame. */
const AIR = 6;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const boxOf = (element: HTMLElement): Box => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};

const isSame = (a: Box | null, b: Box) =>
  a !== null &&
  a.top === b.top &&
  a.left === b.left &&
  a.width === b.width &&
  a.height === b.height;

/**
 * A frame around what the step is about, and the rest of the window a shade
 * darker. It takes no clicks: the user presses the thing itself.
 */
export default function Spotlight({ on }: { on: HTMLElement }) {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const bringIntoView = () => {
      const { top, bottom } = on.getBoundingClientRect();
      const bar = document.querySelector('.tutorial-bar');
      const floor = bar?.getBoundingClientRect().top ?? window.innerHeight;
      if (top >= AIR && bottom <= floor - AIR) return;
      on.scrollIntoView?.({ block: bottom - top > floor ? 'start' : 'center' });
    };
    bringIntoView();
    // Once more when the strip is as high as this step's words need.
    const settled = setTimeout(bringIntoView, 250);
    const follow = () =>
      setBox((last) => {
        const next = boxOf(on);
        return isSame(last, next) ? last : next;
      });
    follow();
    // Lists fill and dialogs open around it without telling anyone.
    const timer = setInterval(follow, 150);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      clearTimeout(settled);
      clearInterval(timer);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [on]);

  if (!box || box.width === 0) return null;
  return (
    <div
      className="tutorial-spotlight"
      aria-hidden="true"
      style={{
        top: box.top - AIR,
        left: box.left - AIR,
        width: box.width + 2 * AIR,
        height: box.height + 2 * AIR,
      }}
    />
  );
}
