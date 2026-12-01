import type { World } from "./worlds";

const marks = {
  moon: <path d="M19.2 15.4A8.1 8.1 0 0 1 8.6 4.8 8.2 8.2 0 1 0 19.2 15.4Z"/>,
  zodiac: <><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3.5 3.5m7 7L19 19m0-14-3.5 3.5m-7 7L5 19"/></>,
  tarot: <><path d="m6 19-3-1 2-14 3 .5M16 4l4 1-2 15-3-.5"/><rect x="7" y="3" width="10" height="18" rx="1.3"/><path d="m12 8 2.6 4-2.6 4-2.6-4Z"/></>,
  horary: <><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="4" ry="10" transform="rotate(-25 12 12)"/></>,
};

export function WorldIcon({world}:{world:Exclude<World,"hall">}) {
  return <svg className="control-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.15"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{marks[world]}</svg>;
}

const actionMarks = {
  home: <><path d="M12 2v20M2 12h20M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Z"/><circle cx="12" cy="12" r="2"/></>,
  next: <path d="M3 12h17m-6-6 6 6-6 6"/>,
  down: <path d="M12 3v17m-6-6 6 6 6-6"/>,
  up: <path d="M12 21V4m-6 6 6-6 6 6"/>,
  launch: <path d="M6 18 18 6M8 6h10v10"/>,
  report: <><path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5"/></>,
  retry: <path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>,
  chart: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18m-9-9v18M7 17l4-7 3 4 3-6"/></>,
};

export function ActionIcon({name}:{name:keyof typeof actionMarks}) {
  return <svg className="control-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{actionMarks[name]}</svg>;
}
