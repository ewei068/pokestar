import { useEffect, useRef, type ReactNode } from "react";

export function OverlayDialog({ label, className, onDismiss, children }: {
  label: string; className: string; onDismiss: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const beganOutside = useRef(false);
  useEffect(() => {
    const panel = dialog.current;
    const opener = document.activeElement;
    panel?.showModal();
    return () => {
      panel?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  const outside = (event: React.MouseEvent<HTMLDialogElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.target === event.currentTarget &&
      (event.clientX < rect.left || event.clientX >= rect.right ||
        event.clientY < rect.top || event.clientY >= rect.bottom);
  };
  return <dialog ref={dialog} className={className} aria-label={label}
    onCancel={event => { event.preventDefault(); onDismiss(); }}
    onPointerDown={event => { beganOutside.current = outside(event); }}
    onClick={event => {
      if (beganOutside.current && outside(event)) onDismiss();
      beganOutside.current = false;
    }}>{children}</dialog>;
}
