import { SCENES } from '../scenes';
import carPark from './images/car-park.webp';
import loadingYard from './images/loading-yard.webp';
import shopFloor from './images/shop-floor.webp';

/**
 * The examples as the start page shows them. The numbers are written here so that the page is there
 * at once. A test works them out again, so they can't drift from the planner.
 */
export const EXAMPLES = [
  { plan: SCENES[0]!, picture: loadingYard, about: 'People, 1 camera', seenWell: '10%' },
  { plan: SCENES[1]!, picture: shopFloor, about: 'People, 1 camera', seenWell: '37%' },
  { plan: SCENES[2]!, picture: carPark, about: 'Cars, 2 cameras', seenWell: '85%' },
] as const;

/** The sample person of the first example, in pixels. */
export const SHRINK = { recorded: 145, received: 24 } as const;
