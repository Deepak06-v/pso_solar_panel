import { LandscapeResponse, SearchBoundaries } from '../types';

export const CANVAS_PAD = {
  left: 55,
  right: 75,
  top: 25,
  bottom: 45,
};

export function getViridisColor(t: number): string {
  const norm = Math.min(1, Math.max(0, t));
  const stops = [
    { t: 0.0, r: 68, g: 1, b: 84 },     // Deep purple
    { t: 0.25, r: 59, g: 82, b: 139 },  // Navy blue
    { t: 0.5, r: 33, g: 145, b: 140 },  // Teal
    { t: 0.75, r: 94, g: 201, b: 98 },  // Green
    { t: 1.0, r: 253, g: 231, b: 37 },  // Bright yellow
  ];
  let lower = stops[0];
  let upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (norm >= stops[i].t && norm <= stops[i + 1].t) {
      lower = stops[i];
      upper = stops[i + 1];
      break;
    }
  }
  const frac = upper.t === lower.t ? 0 : (norm - lower.t) / (upper.t - lower.t);
  const r = Math.round(lower.r + frac * (upper.r - lower.r));
  const g = Math.round(lower.g + frac * (upper.g - lower.g));
  const b = Math.round(lower.b + frac * (upper.b - lower.b));
  return `rgb(${r}, ${g}, ${b})`;
}

export function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

export function mapToCanvas(
  tilt: number,
  azimuth: number,
  boundaries: SearchBoundaries,
  width: number,
  height: number
): [number, number] {
  const graphW = width - CANVAS_PAD.left - CANVAS_PAD.right;
  const graphH = height - CANVAS_PAD.top - CANVAS_PAD.bottom;
  const normTilt =
    (tilt - boundaries.min_tilt) / Math.max(1e-4, boundaries.max_tilt - boundaries.min_tilt);
  const normAz =
    (azimuth - boundaries.min_azimuth) / Math.max(1e-4, boundaries.max_azimuth - boundaries.min_azimuth);
  return [
    CANVAS_PAD.left + normTilt * graphW,
    CANVAS_PAD.top + (1 - normAz) * graphH,
  ];
}

export function drawHeatmapAndAxes(
  ctx: CanvasRenderingContext2D,
  landscape: LandscapeResponse | null,
  boundaries: SearchBoundaries,
  width: number,
  height: number
) {
  const { left: padLeft, right: padRight, top: padTop, bottom: padBottom } = CANVAS_PAD;
  const graphW = width - padLeft - padRight;
  const graphH = height - padTop - padBottom;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  if (landscape && landscape.energy_matrix.length > 0) {
    const minE = landscape.min_energy;
    const maxE = landscape.max_energy;
    const eSpan = Math.max(1e-4, maxE - minE);
    const numAzRows = landscape.energy_matrix.length;
    const numTiltCols = landscape.tilts.length;
    const cellW = graphW / Math.max(1, numTiltCols - 1);
    const cellH = graphH / Math.max(1, numAzRows - 1);

    for (let r = 0; r < numAzRows - 1; r++) {
      for (let c = 0; c < numTiltCols - 1; c++) {
        const val = landscape.energy_matrix[r][c];
        const normVal = (val - minE) / eSpan;
        const [cx, cy] = mapToCanvas(landscape.tilts[c], landscape.azimuths[r], boundaries, width, height);
        ctx.fillStyle = getViridisColor(normVal);
        ctx.fillRect(cx, cy - cellH, cellW + 0.6, cellH + 0.6);
      }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const x = padLeft + (graphW / 6) * i;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + graphH);
      ctx.stroke();

      const y = padTop + (graphH / 6) * i;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + graphW, y);
      ctx.stroke();
    }

    // Viridis colorbar
    const barX = padLeft + graphW + 16;
    const barW = 12;
    const barY = padTop;
    const barH = graphH;
    for (let py = 0; py < barH; py++) {
      ctx.fillStyle = getViridisColor(1 - py / barH);
      ctx.fillRect(barX, barY + py, barW, 1);
    }
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.font = '9px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${maxE.toFixed(2)}`, barX + barW + 4, barY + 4);
    ctx.fillText(`${((maxE + minE) / 2).toFixed(2)}`, barX + barW + 4, barY + barH / 2);
    ctx.fillText(`${minE.toFixed(2)}`, barX + barW + 4, barY + barH - 4);

    ctx.save();
    ctx.translate(barX + barW + 36, barY + barH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.fillStyle = '#444444';
    ctx.textAlign = 'center';
    ctx.fillText('kWh/day', 0, 0);
    ctx.restore();
  } else {
    ctx.strokeStyle = '#E5E5E5';
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft, padTop, graphW, graphH);
  }

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(padLeft, padTop, graphW, graphH);

  // X-axis ticks & label
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#666666';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const tiltStep = (boundaries.max_tilt - boundaries.min_tilt) / 6;
  for (let i = 0; i <= 6; i++) {
    const t = boundaries.min_tilt + i * tiltStep;
    const [x] = mapToCanvas(t, boundaries.min_azimuth, boundaries, width, height);
    ctx.fillText(`${t.toFixed(0)}°`, x, padTop + graphH + 6);
  }
  ctx.font = '500 12px "DM Sans", sans-serif';
  ctx.fillStyle = '#111111';
  ctx.fillText('Panel Tilt Angle (degrees)', padLeft + graphW / 2, padTop + graphH + 26);

  // Y-axis ticks & label
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#666666';
  const azStep = (boundaries.max_azimuth - boundaries.min_azimuth) / 6;
  for (let i = 0; i <= 6; i++) {
    const az = boundaries.min_azimuth + i * azStep;
    const [, y] = mapToCanvas(boundaries.min_tilt, az, boundaries, width, height);
    ctx.fillText(`${az.toFixed(0)}°`, padLeft - 8, y);
  }
  ctx.save();
  ctx.translate(14, padTop + graphH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.font = '500 12px "DM Sans", sans-serif';
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.fillText('Panel Azimuth Orientation (degrees)', 0, 0);
  ctx.restore();
}
