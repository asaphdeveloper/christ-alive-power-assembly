import { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { LoadingSpinner } from '../LoadingSpinner';
import './ConfirmationModal.css';

export function ConfirmationModal({
  title,
  description,
  confirmLabel = 'Confirm',
  pendingLabel = 'Working…',
  cancelLabel = 'Cancel',
  isPending = false,
  error = '',
  onConfirm,
  onCancel,
  icon: Icon = Trash2,
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    cancelRef.current?.focus();
    return () => previousFocusRef.current?.focus?.();
  }, []);

  function handleKeyDown(event) {
    if (event.key === 'Escape' && !isPending) {
      onCancel();
      return;
    }
    if (event.key !== 'Tab') return;
    const controls = dialogRef.current?.querySelectorAll('button:not(:disabled)');
    if (!controls?.length) return;
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className='confirmation-modal-backdrop'
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) onCancel();
      }}
    >
      <section
        ref={dialogRef}
        className='confirmation-modal'
        role='alertdialog'
        aria-modal='true'
        aria-labelledby='confirmation-modal-title'
        aria-describedby='confirmation-modal-description'
        onKeyDown={handleKeyDown}
      >
        <div className='confirmation-modal-icon' aria-hidden='true'>
          <Icon size={20} />
        </div>
        <h2 id='confirmation-modal-title'>{title}</h2>
        <p id='confirmation-modal-description'>{description}</p>
        {error && <p className='confirmation-modal-error' role='alert'>{error}</p>}
        <div className='confirmation-modal-actions'>
          <button
            ref={cancelRef}
            type='button'
            disabled={isPending}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            className='is-danger'
            type='button'
            disabled={isPending}
            aria-busy={isPending}
            onClick={onConfirm}
          >
            {isPending ? <LoadingSpinner size='small' className='confirmation-modal-spinner' /> : null}
            {isPending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
