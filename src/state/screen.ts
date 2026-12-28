import { useSyncExternalStore } from 'react';

/** The address after the # tells the two screens apart, so the back button works between them. */
export const PLANNER_HASH = '#plan';

export type Screen = 'start' | 'planner';

const subscribe = (onChange: () => void) => {
  addEventListener('hashchange', onChange);
  return () => removeEventListener('hashchange', onChange);
};

const current = (): Screen => (location.hash === PLANNER_HASH ? 'planner' : 'start');

export const useScreen = (): Screen => useSyncExternalStore(subscribe, current);

export const openPlanner = (): void => {
  location.hash = PLANNER_HASH;
};
