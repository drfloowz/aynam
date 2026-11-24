export interface Point {
  x: number;
  y: number;
}

/** Pencerenin (genişlik × yükseklik) görünür alan içinde kalmasını sağlar. */
export function clampToViewport(
  pos: Point,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8,
): Point {
  const maxX = Math.max(margin, viewport.width - size.width - margin);
  const maxY = Math.max(margin, viewport.height - size.height - margin);
  return {
    x: Math.min(Math.max(pos.x, margin), maxX),
    y: Math.min(Math.max(pos.y, margin), maxY),
  };
}
