const PATHS = {
  plus: 'M10 4v12M4 10h12',
  down: 'm5 8 5 5 5-5',
  undo: 'M7 3 3 7l4 4M3 7h8.5a4.5 4.5 0 0 1 0 9H7',
  redo: 'm13 3 4 4-4 4M17 7H8.5a4.5 4.5 0 0 0 0 9H13',
  slide: 'm7 5-5 5 5 5M13 5l5 5-5 5',
} as const;

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
