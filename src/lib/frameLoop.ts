/**
 * The page's one requestAnimationFrame loop. Everything that animates per frame (the ambient field,
 * the opener's wire assembly, the service figures) subscribes here instead of running its own loop.
 *
 * The loop runs only while something is subscribed and the tab is visible; a hidden tab cancels it
 * and a visible one resumes it. Subscribers clamp their own dt, so the gap is harmless.
 */

type FrameCallback = (now: number) => void;

const subscribers = new Set<FrameCallback>();
let raf = 0;

function tick(now: number) {
  raf = 0;
  for (const callback of [...subscribers]) callback(now);
  schedule();
}

function schedule() {
  if (raf || !subscribers.size || document.visibilityState !== 'visible') return;
  raf = requestAnimationFrame(tick);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    schedule();
  } else {
    cancelAnimationFrame(raf);
    raf = 0;
  }
});

/** Runs callback on every frame until the returned function is called. */
export function onFrame(callback: FrameCallback): () => void {
  subscribers.add(callback);
  schedule();
  return () => {
    subscribers.delete(callback);
  };
}
