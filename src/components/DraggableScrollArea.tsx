import React, { useRef, useState } from 'react';

interface DraggableScrollAreaProps {
  children: React.ReactNode;
  className?: string;
  maxHeightClass?: string;
}

const INTERACTIVE_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A', 'OPTION', 'LABEL']);

function isInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  let curr: HTMLElement | null = target;
  while (curr) {
    if (INTERACTIVE_TAGS.has(curr.tagName)) return true;
    if (curr.dataset.noDrag === 'true') return true;
    curr = curr.parentElement;
  }
  return false;
}

/**
 * Enables smooth grab-and-drag scrolling (arrastre) in both horizontal and vertical directions
 * while keeping mouse wheel scrolling strictly contained inside the table container.
 */
export const DraggableScrollArea: React.FC<DraggableScrollAreaProps> = ({
  children,
  className = '',
  maxHeightClass = 'max-h-[calc(100vh-220px)]',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    moved: false,
  });

  const [isDragging, setIsDragging] = useState(false);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only primary button
    if (e.button !== 0) return;
    if (isInteractiveElement(e.target)) return;

    const el = containerRef.current;
    if (!el) return;

    dragState.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const state = dragState.current;
    if (!state.active) return;

    const el = containerRef.current;
    if (!el) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      state.moved = true;
    }

    el.scrollLeft = state.scrollLeft - dx;
    el.scrollTop = state.scrollTop - dy;
  };

  const endDrag = () => {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    setIsDragging(false);
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      className={`overflow-auto sheet-scroll overscroll-contain ${maxHeightClass} ${
        isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
      } ${className}`}
    >
      {children}
    </div>
  );
};
