import type { World } from "./worlds";

const marks = {
  moon: <path d="M19.2 15.4A8.1 8.1 0 0 1 8.6 4.8 8.2 8.2 0 1 0 19.2 15.4Z"/>,
  zodiac: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3.5 3.5m7 7L19 19m0-14-3.5 3.5m-7 7L5 19"/></>,
  tarot: <><path d="m6 19-3-1 2-14 3 .5M16 4l4 1-2 15-3-.5"/><rect x="7" y="3" width="10" height="18" rx="1.3"/><path d="m12 8 2.6 4-2.6 4-2.6-4Z"/></>,
  horary: <><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="4" ry="10" transform="rotate(-25 12 12)"/></>,
};

export function WorldIcon({world}:{world:Exclude<World,"hall">}) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.15"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{marks[world]}</svg>;
}
