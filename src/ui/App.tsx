import { lazy, Suspense } from 'react';
import { useScreen } from '../state/screen';
import { StartPage } from './StartPage';

const NotLoaded = () => (
  <p className="not-loaded" role="alert">
    The planner could not be loaded. Check your connection and reload the page.
  </p>
);

// The planner brings the 3D library with it, which the start page does not need.
const Planner = lazy(() =>
  import('./Planner').then(
    ({ Planner }) => ({ default: Planner }),
    () => ({ default: NotLoaded }),
  ),
);

export const App = () =>
  useScreen() === 'planner' ? (
    <Suspense fallback={<div className="app" aria-busy="true" />}>
      <Planner />
    </Suspense>
  ) : (
    <StartPage />
  );
