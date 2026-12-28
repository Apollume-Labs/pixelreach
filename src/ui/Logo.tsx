interface Props {
  /** Leaves out "by Apollume" where there is no room for it. */
  short?: boolean;
}

/** The name with its sign: a large white square for what is seen, a small one for what is missed. */
export function Logo({ short = false }: Props) {
  return (
    <span className="logo">
      <svg className="logo-mark" viewBox="0 0 28 28" aria-hidden="true">
        <path fill="currentColor" d="M0 7h14v14H0z" />
        <path className="accent" d="M16.5 13h8v8h-8z" />
      </svg>
      <span className="logo-name">Pixelreach</span>
      {!short && (
        <span className="logo-by">
          by
          <svg viewBox="0 -5 250 250" aria-hidden="true">
            <path
              fill="currentColor"
              d="M20 220 104 20h32l50.4 120h-36L120 67.6 56 220Zm148.9-36h36l15.1 36h-36Z"
            />
            <path className="accent" d="M100 151h146v22H100z" />
          </svg>
          <span>Apollume</span>
        </span>
      )}
    </span>
  );
}
