import './LoadingSpinner.css';

export function LoadingSpinner({ className = '', size = 'default' }) {
  const classes = ['loading-spinner', `loading-spinner--${size}`, className]
    .filter(Boolean)
    .join(' ');

  return <span className={classes} aria-hidden='true' />;
}
