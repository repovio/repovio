/**
 * Keep the focus of a dialog that another component opens, because such a dialog has no trigger of its own.
 *
 * @returns Content options for the dialog.
 */
export function useDialogFocus() {
  let previousFocus: HTMLElement | null = null;

  return {
    /** Returns the focus to the element that had it. */
    onCloseAutoFocus: (event: Event): void => {
      event.preventDefault();
      if (previousFocus?.isConnected) previousFocus.focus();
      previousFocus = null;
    },
    /** Remembers the focused element. */
    onOpenAutoFocus: (): void => {
      previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
  };
}
