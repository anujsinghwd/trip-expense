interface LoaderProps {
  size?: 'sm' | 'md' | 'lg';
  fullScreen?: boolean;
  inline?: boolean;
  label?: string;
}

export function Loader({
  size = 'md',
  fullScreen = false,
  inline = false,
  label,
}: LoaderProps) {
  const ring = (
    <span
      className={`loader-ring loader-ring-${size}`}
      role="status"
      aria-label={label || 'Loading'}
    />
  );

  if (inline) {
    return ring;
  }

  if (fullScreen) {
    return (
      <div className="loader-fullscreen">
        {ring}
        {label && <span className="muted">{label}</span>}
      </div>
    );
  }

  return (
    <div className="loader-block">
      {ring}
      {label && <span className="muted">{label}</span>}
    </div>
  );
}
