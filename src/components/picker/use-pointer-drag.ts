import type { PointerEvent } from "react";

/** A position inside the dragged element: 0 to 1 on each axis. */
export interface DragPoint {
  x: number;
  y: number;
}

interface PointerDragOptions {
  onDrag: (point: DragPoint) => void;
  /** Called once when the pointer is released or the drag is cancelled. */
  onEnd?: () => void;
}

function pointOf(event: PointerEvent<HTMLElement>): DragPoint {
  const rect = event.currentTarget.getBoundingClientRect();
  const ratio = (offset: number, size: number) =>
    size <= 0 ? 0 : Math.min(1, Math.max(0, offset / size));
  return {
    x: ratio(event.clientX - rect.left, rect.width),
    y: ratio(event.clientY - rect.top, rect.height),
  };
}

/**
 * Pointer handlers for a draggable track or area. The element captures the
 * pointer on press, so the drag keeps tracking outside its bounds and works
 * the same for mouse, pen and touch. Give the element `touch-none` so a touch
 * drag does not scroll the page.
 */
export function pointerDragHandlers({ onDrag, onEnd }: PointerDragOptions) {
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      // Ignore secondary mouse buttons; touch and pen report button 0.
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      onDrag(pointOf(event));
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      onDrag(pointOf(event));
    },
    onLostPointerCapture() {
      // Fires after release and after a cancelled touch alike.
      onEnd?.();
    },
  };
}
