import type React from 'react';
import { useEffect, useRef } from 'react';

export interface ActivateProps {
    tabIndex: number;
    'data-clickable': '';
    'aria-label'?: string;
    onClick: (event: React.SyntheticEvent) => void;
    onKeyDown: (event: React.KeyboardEvent) => void;
}

// Props that make a non-button element (a table row, a name) open something
// from the keyboard as well as the mouse: focusable, Enter/Space activate.
// Keys pressed on a nested control (checkbox, input, button) are left alone.
export function activateProps(
    handler: (event: React.SyntheticEvent) => void,
    label?: string
): ActivateProps {
    return {
        tabIndex: 0,
        'data-clickable': '',
        ...(label ? { 'aria-label': label } : {}),
        onClick: handler,
        onKeyDown: (event: React.KeyboardEvent) => {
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
export function useDialog(
    onClose: (() => void) | undefined,
    open = true
): React.RefObject<HTMLDivElement | null> {
    const dialogRef = useRef<HTMLDivElement | null>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!open) return undefined;
        const dialog = dialogRef.current;
        const opener = document.activeElement as HTMLElement | null;
        if (dialog && !dialog.contains(document.activeElement)) {
            dialog.focus({ preventScroll: true });
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (!dialogRef.current) return;
            if (event.key === 'Escape') {
                event.stopPropagation();
                onCloseRef.current?.();
                return;
            }
            if (event.key !== 'Tab') return;
            const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
                el => el.offsetParent !== null
            );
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
            if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
                opener.focus({ preventScroll: true });
            }
        };
    }, [open]);

    return dialogRef;
}
