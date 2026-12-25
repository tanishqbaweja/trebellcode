import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type RefObject, type SyntheticEvent } from "react";
import { showModalAtCaret } from "../keys/focus";
import { pressOnce } from "../press/press-once";

/**
 * A large window over the view (LAYOUT-MODAL-01): it opens as a modal dialog, which gives the keyboard back as it goes. focus puts the keyboard where
 * it starts. escape is the browser's own wish to close it, and close a press outside it. A press that began inside it and ended outside is a
 * selection, not a wish to close.
 */
export function useModal({ focus, escape, close }: { readonly focus: () => void; readonly escape: () => void; readonly close: () => void }): {
  readonly dialog: RefObject<HTMLDialogElement | null>;
  readonly leaves: {
    readonly onCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
    readonly onPointerDown: (event: PointerEvent<HTMLDialogElement>) => void;
    readonly onClick: (event: MouseEvent<HTMLDialogElement>) => void;
  };
} {
  const dialog = useRef<HTMLDialogElement>(null);
  const outside = useRef(false);
  useLayoutEffect(() => {
    const end = showModalAtCaret(dialog.current!);
    focus();
    return end;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once, as it opens.
  }, []);
  return {
    dialog,
    leaves: {
      onCancel: event => {
        event.preventDefault();
        if (event.target === event.currentTarget) escape();
      },
      onPointerDown: event => { outside.current = event.target === event.currentTarget; },
      onClick: event => { if (outside.current && event.target === event.currentTarget) pressOnce(close)(event); },
    },
  };
}
