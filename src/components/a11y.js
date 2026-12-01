import { useEffect, useRef } from 'react';

// Props that make a non-button element (a table row, a name) open something
// from the keyboard as well as the mouse: focusable, Enter/Space activate.
// Keys pressed on a nested control (checkbox, input, button) are left alone.
export function activateProps(handler, label) {
    return {
        tabIndex: 0,
        'data-clickable': '',
        ...(label ? { 'aria-label': label } : {}),
        onClick: handler,
        onKeyDown: (event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                handler(event);
            }
        }
    };
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Modal behaviour for a dialog element: moves focus into it, keeps Tab inside
// it, closes on Escape, and gives focus back to whatever opened it.
// Escape is stopped here so screens behind the dialog never see it.
export function useDialog(onClose, open = true) {
    const dialogRef = useRef(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!open) return undefined;
        const dialog = dialogRef.current;
        const opener = document.activeElement;
        if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });

        const onKeyDown = (event) => {
            if (!dialogRef.current) return;
            if (event.key === 'Escape') {
                event.stopPropagation();
                onCloseRef.current?.();
                return;
            }
            if (event.key !== 'Tab') return;
            const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
            if (items.length === 0) {
                event.preventDefault();
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown, true);
        return () => {
            document.removeEventListener('keydown', onKeyDown, true);
            if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus({ preventScroll: true });
        };
    }, [open]);

    return dialogRef;
}
