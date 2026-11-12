// client/src/components/Modal.jsx
import { useEffect, useRef } from 'react';

// Uses the browser's built-in <dialog>: it traps focus, closes on Esc, and dims the page.
// Render it only while it should be open:  {open && <Modal ...>}
export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      onCancel={(e) => { e.preventDefault(); onClose(); }}                 // Esc key
      onClick={(e) => { if (e.target === ref.current) onClose(); }}        // click on the dark backdrop
    >
      <div className="modal-head">
        <h3>{title}</h3>
        <button className="icon-btn" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <div className="modal-body">{children}</div>
    </dialog>
  );
}