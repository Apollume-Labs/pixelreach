/** Colours and light of one picture of the site. */
export interface Look {
  /** Lines and marks of what is selected. */
  ink: string;
  /** Lines and marks of everything else. */
  mark: string;
  ground: string;
  /** Ground beyond the site. The map and the report leave it out. */
  surroundings?: string;
  block: string;
  blockEdge: string;
  grid: string;
  good: string;
  small: string;
  /** Vests and vehicles, so that the sample target stands out. */
  signal: string;
  /** Light from the sky, light from the ground, and sunlight. */
  sky: number;
  bounce: string;
  sun: number;
  /** How solid the view of a camera is drawn, from 0 to 1. */
  viewFill: number;
}

/** The 3D view in the planner. */
export const MAP: Look = {
  ink: '#f2f2f0',
  mark: '#9a9aa3',
  ground: '#212126',
  block: '#5c5c66',
  blockEdge: '#7c7c87',
  grid: '#34343b',
  good: '#f2f2f0',
  small: '#ff5a1f',
  signal: '#ff5a1f',
  sky: 1.5,
  bounce: '#33333a',
  sun: 1.9,
  viewFill: 0.09,
};

/** What a camera on the site records. */
export const DAYLIGHT: Look = {
  ...MAP,
  ground: '#b2b6b9',
  surroundings: '#bcc0c3',
  block: '#eceef0',
  signal: '#ff6a00',
  sky: 2.1,
  bounce: '#b9bec6',
  sun: 2.1,
};

/** The printed report. */
export const PAPER: Look = {
  ink: '#16161a',
  mark: '#77777f',
  ground: '#cfcfcb',
  block: '#ffffff',
  blockEdge: '#8b8b90',
  grid: '#bdbdb8',
  good: '#1d1d21',
  small: '#ff5a1f',
  signal: '#ff5a1f',
  sky: 2.2,
  bounce: '#c9c9c6',
  sun: 1.9,
  viewFill: 0.05,
};
