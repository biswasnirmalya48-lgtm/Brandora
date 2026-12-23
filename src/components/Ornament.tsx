export function Divider({
  tone = 'ink',
  className = '',
}: {
  tone?: 'ink' | 'gold' | 'light';
  className?: string;
}) {
  return (
    <div className={`ornament ornament--${tone} ${className}`.trim()} aria-hidden="true">
      <span className="ornament__line" />
      <span className="ornament__diamond" />
      <span className="ornament__line" />
    </div>
  );
}

export function Roundel({
  monogram,
  size = 'md',
  tone = 'paper',
  label,
}: {
  monogram: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'paper' | 'dark' | 'gold';
  label?: string;
}) {
  return (
    <span
      className={`roundel roundel--${size} roundel--${tone}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="roundel__letter">{monogram}</span>
    </span>
  );
}

/** Decorative corner ticks for framed panels. */
export function Corners() {
  return (
    <span className="corners" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
