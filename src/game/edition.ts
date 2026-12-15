import { COAST_PATH, COLS, goalLetter } from "./routes";

/** Selected by Vite at build time. URL parameters cannot change the edition. */
declare const __DEMO__: boolean;
export const DEMO = typeof __DEMO__ !== 'undefined' && __DEMO__;

/** Only rewards on the fixed route are available in the demo. */
export const DEMO_GOAL = DEMO ? goalLetter(COAST_PATH[COLS - 1]) : null;

/** Keep demo preferences, badges and records separate, even on the same origin. */
export const SAVE_PREFIX = DEMO ? 'sunset-coast-run.demo-e' : 'sunset-coast-run';
