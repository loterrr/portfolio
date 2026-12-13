export function resolveSwipeTab(
  currentIndex: number,
  tabCount: number,
  dx: number,
  dy: number,
  durationMs: number,
): number | null {
  if (tabCount <= 1) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX <= absY * 1.35) return null;

  const velocity = absX / Math.max(1, durationMs);
  const isFlick = absX >= 28 && velocity >= 0.35;
  if (absX < 48 && !isFlick) return null;

  const nextIndex = Math.max(0, Math.min(tabCount - 1, currentIndex + (dx < 0 ? 1 : -1)));
  return nextIndex === currentIndex ? null : nextIndex;
}

export function swipeDragOffset(dx: number, atEdge: boolean): number {
  if (atEdge) {
    return Math.max(-28, Math.min(28, dx * 0.2));
  }
  return Math.max(-90, Math.min(90, dx * 0.45));
}
