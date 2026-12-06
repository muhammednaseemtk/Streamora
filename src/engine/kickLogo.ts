/**
 * Official Kick brand mark ("K") SVG specification.
 * ViewBox: 0 0 24 24, official brand green: #53FC18.
 * The glyph spans x = [1.333, 22.667] (width 21.334, 8 modules) and y = [0, 24] (height 24, 9 modules).
 */
export const KICK_BRAND_GREEN = '#53FC18';

export const KICK_LOGO_VIEWBOX = '0 0 24 24';

export const KICK_LOGO_SVG_PATH =
  'M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z';

export const KICK_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${KICK_LOGO_VIEWBOX}" fill="${KICK_BRAND_GREEN}"><path d="${KICK_LOGO_SVG_PATH}"/></svg>`;

/** Natural width-to-height ratio of the official Kick K glyph (8:9 modules). */
export const KICK_LOGO_ASPECT_RATIO = 8 / 9;

let cachedKickPath2D: Path2D | null = null;

function getKickPath2D(): Path2D | null {
  if (typeof Path2D === 'undefined') {
    return null;
  }
  if (!cachedKickPath2D) {
    cachedKickPath2D = new Path2D(KICK_LOGO_SVG_PATH);
  }
  return cachedKickPath2D;
}

function traceOfficialKickPolygon(ctx: CanvasRenderingContext2D): void {
  const u = 24 / 9;
  const x0 = 4 / 3;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.lineTo(x0 + 3 * u, 0);
  ctx.lineTo(x0 + 3 * u, 2 * u);
  ctx.lineTo(x0 + 4 * u, 2 * u);
  ctx.lineTo(x0 + 4 * u, u);
  ctx.lineTo(x0 + 5 * u, u);
  ctx.lineTo(x0 + 5 * u, 0);
  ctx.lineTo(x0 + 8 * u, 0);
  ctx.lineTo(x0 + 8 * u, 3 * u);
  ctx.lineTo(x0 + 7 * u, 3 * u);
  ctx.lineTo(x0 + 7 * u, 4 * u);
  ctx.lineTo(x0 + 6 * u, 4 * u);
  ctx.lineTo(x0 + 6 * u, 5 * u);
  ctx.lineTo(x0 + 7 * u, 5 * u);
  ctx.lineTo(x0 + 7 * u, 6 * u);
  ctx.lineTo(x0 + 8 * u, 6 * u);
  ctx.lineTo(x0 + 8 * u, 9 * u);
  ctx.lineTo(x0 + 5 * u, 9 * u);
  ctx.lineTo(x0 + 5 * u, 8 * u);
  ctx.lineTo(x0 + 4 * u, 8 * u);
  ctx.lineTo(x0 + 4 * u, 7 * u);
  ctx.lineTo(x0 + 3 * u, 7 * u);
  ctx.lineTo(x0 + 3 * u, 9 * u);
  ctx.lineTo(x0, 9 * u);
  ctx.closePath();
}

/**
 * Draws the exact official Kick "K" SVG vector logo at (x, y) with height `size`,
 * flush-aligned to `x` on the left so visual width is `size * (8 / 9)`.
 */
export function drawOfficialKickLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  options?: {
    color?: string;
    shadow?: boolean;
  }
): void {
  const scale = size / 24;
  const xOffset = 4 / 3; // Left glyph edge inside the 24x24 viewBox

  ctx.save();
  ctx.translate(x - xOffset * scale, y);
  ctx.scale(scale, scale);

  if (options?.shadow) {
    ctx.shadowColor = 'rgba(9, 11, 13, 0.85)';
    ctx.shadowBlur = 6 / Math.max(0.1, scale);
  }

  ctx.fillStyle = options?.color ?? KICK_BRAND_GREEN;
  const path = getKickPath2D();
  if (path) {
    ctx.fill(path);
  } else {
    traceOfficialKickPolygon(ctx);
    ctx.fill();
  }
  ctx.restore();
}
