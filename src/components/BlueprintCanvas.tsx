import { useState, useEffect, useRef } from 'react';
import { KinematicParams } from '../types';
import { solveKinematics } from '../kinematics';
import { setupSharpCanvas, getFitLayout } from '../canvas-utils';

export const BlueprintCanvas: React.FC<{ params: KinematicParams }> = ({ params }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(([entry]) => setCanvasWidth(Math.floor(entry.contentRect.width)));
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const H = 540;
    const ctx = setupSharpCanvas(canvas, canvasWidth, H);
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, H);
    ctx.fillStyle = '#fafafa';
    ctx.fillRect(0, 0, canvasWidth, H);

    const { scale, offsetX, offsetY } = getFitLayout(canvasWidth, H, params);
    const rx = (x: number) => offsetX + x * scale;
    const ry = (y: number) => offsetY - y * scale;
    const pos = solveKinematics(45, params);

    // colour palette
    const c = {
      axis: '#94a3b8',
      dim: '#64748b',
      dimDash: '#cbd5e1',
      crank: '#059669',
      conrod: '#2563eb',
      rocker: '#ea580c',
      pinOfs: '#dc2626',
      table: '#92400e',
      saw: '#475569',
      label: '#1e293b',
    };

    // ── helpers (real coords) ──
    const line = (x1: number, y1: number, x2: number, y2: number, color: string, w: number, dash: number[] = []) => {
      ctx.beginPath();
      if (dash.length) ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.moveTo(rx(x1), ry(y1)); ctx.lineTo(rx(x2), ry(y2));
      ctx.stroke();
      ctx.setLineDash([]);
    };
    const lbl = (x: number, y: number, str: string, size = 10, color = c.label, align: CanvasTextAlign = 'left') => {
      ctx.fillStyle = color;
      ctx.font = `500 ${size}px Inter, system-ui`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, rx(x), ry(y));
    };

    // ── helpers (pixel coords) ──
    const plbl = (px: number, py: number, str: string, size = 10, color = c.label, align: CanvasTextAlign = 'left') => {
      ctx.fillStyle = color;
      ctx.font = `500 ${size}px Inter, system-ui`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, px, py);
    };

    // ──────────── 1. Center lines ────────────
    line(-120, 0, params.dx + 160, 0, c.axis, 0.8, [6, 4]);

    // ──────────── 2. Links ────────────
    // crank
    line(0, 0, pos.Ax, pos.Ay, c.crank, 2.5);
    lbl(pos.Ax / 2, pos.Ay / 2 + 14, `r = ${params.r}`, 10, c.crank, 'center');
    // conrod
    line(pos.Ax, pos.Ay, pos.Bx, pos.By, c.conrod, 2.5);
    lbl((pos.Ax + pos.Bx) / 2, (pos.Ay + pos.By) / 2 + 14, `l = ${params.l}`, 10, c.conrod, 'center');
    // rocker
    line(pos.O2x, pos.O2y, pos.Cx, pos.Cy, c.rocker, 3);
    lbl((pos.O2x + pos.Cx) / 2 + 16, (pos.O2y + pos.Cy) / 2, `O₂C = ${params.o2c}`, 10, c.rocker, 'center');
    // pin offset
    line(pos.Cx, pos.Cy, pos.Bx, pos.By, c.pinOfs, 2.5);
    if (params.cb > 0) {
      lbl((pos.Cx + pos.Bx) / 2 + 16, (pos.Cy + pos.By) / 2, `CB = ${params.cb}`, 10, c.pinOfs, 'center');
    }

    // ──────────── 3. Dimensions (pixel-space) ────────────
    const dimYpx = ry(Math.min(0, params.dy) - 30); // y-level for horizontal dims

    // horizontal: dx
    const o1px = rx(0);
    const o2px = rx(params.dx);
    ctx.strokeStyle = c.dim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(o1px, dimYpx); ctx.lineTo(o2px, dimYpx);
    ctx.stroke();
    // ticks
    ctx.beginPath();
    ctx.moveTo(o1px, dimYpx - 4); ctx.lineTo(o1px, dimYpx + 4);
    ctx.moveTo(o2px, dimYpx - 4); ctx.lineTo(o2px, dimYpx + 4);
    ctx.stroke();
    // extension lines
    ctx.strokeStyle = c.dimDash;
    ctx.lineWidth = 0.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(o1px, ry(0)); ctx.lineTo(o1px, dimYpx - 6);
    ctx.moveTo(o2px, ry(params.dy)); ctx.lineTo(o2px, dimYpx - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    // label
    plbl((o1px + o2px) / 2, dimYpx - 12, `dx = ${params.dx}`, 10, c.dim, 'center');

    // vertical: dy
    if (params.dy !== 0) {
      const dimXpx = rx(params.dx) + 32;
      const oy0 = ry(0);
      const oydy = ry(params.dy);
      ctx.strokeStyle = c.dim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dimXpx, oy0); ctx.lineTo(dimXpx, oydy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dimXpx - 4, oy0); ctx.lineTo(dimXpx + 4, oy0);
      ctx.moveTo(dimXpx - 4, oydy); ctx.lineTo(dimXpx + 4, oydy);
      ctx.stroke();
      ctx.strokeStyle = c.dimDash;
      ctx.lineWidth = 0.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(rx(0), oy0); ctx.lineTo(dimXpx + 5, oy0);
      ctx.moveTo(rx(params.dx), oydy); ctx.lineTo(dimXpx + 5, oydy);
      ctx.stroke();
      ctx.setLineDash([]);
      plbl(dimXpx + 18, (oy0 + oydy) / 2, `dy = ${params.dy}`, 10, c.dim, 'center');
    }

    // ──────────── 4. Table ────────────
    line(-60, params.tableY, params.dx + 120, params.tableY, c.table, 1.5, [6, 3]);
    const tpx = rx(params.dx + 10);
    const tpy = ry(params.tableY + 12);
    plbl(tpx, tpy, 'TABLA', 9, c.table, 'left');

    // ──────────── 5. Saw blade ────────────
    const sr = params.D / 2;
    ctx.beginPath();
    ctx.arc(rx(pos.Cx), ry(pos.Cy), sr * scale, 0, 2 * Math.PI);
    ctx.strokeStyle = c.saw;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
    ctx.fill();
    // centre cross
    const cr = 5;
    line(pos.Cx - cr, pos.Cy, pos.Cx + cr, pos.Cy, c.saw, 1);
    line(pos.Cx, pos.Cy - cr, pos.Cx, pos.Cy + cr, c.saw, 1);
    // diameter label at 45°
    const dang = Math.PI / 4;
    lbl(pos.Cx + sr * 0.65 * Math.cos(dang), pos.Cy + sr * 0.65 * Math.sin(dang), `ø${params.D}`, 10, c.saw, 'center');

    // ──────────── 6. Joint labels (pixel-space to avoid overlap) ────────────
    const pin = (px: number, py: number, label: string) => {
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, 2 * Math.PI);
      ctx.fillStyle = c.label;
      ctx.fill();
      plbl(px + 10, py - 10, label, 11, c.label, 'left');
    };
    pin(rx(0), ry(0), 'O₁');
    pin(rx(pos.O2x), ry(pos.O2y), 'O₂');
    pin(rx(pos.Ax), ry(pos.Ay), 'A');
    pin(rx(pos.Bx), ry(pos.By), 'B');
    pin(rx(pos.Cx), ry(pos.Cy), 'C');

    // ──────────── 7. O₁ reference circle ────────────
    ctx.beginPath();
    ctx.arc(rx(0), ry(0), 8, 0, 2 * Math.PI);
    ctx.strokeStyle = c.axis;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    plbl(rx(0), ry(0) + 18, 'ORIJIN', 8, c.axis, 'center');

    // ──────────── 8. Scale bar (pixel-space) ────────────
    const sclPx = canvasWidth - 110;
    const sclPy = H - 40;
    const sclLen = 80;
    ctx.strokeStyle = c.dim;
    ctx.lineWidth = 1;
    // horizontal line with ticks
    ctx.beginPath();
    ctx.moveTo(sclPx, sclPy); ctx.lineTo(sclPx + sclLen, sclPy);
    ctx.moveTo(sclPx, sclPy - 4); ctx.lineTo(sclPx, sclPy + 4);
    ctx.moveTo(sclPx + sclLen, sclPy - 4); ctx.lineTo(sclPx + sclLen, sclPy + 4);
    ctx.stroke();
    plbl(sclPx + sclLen / 2, sclPy + 14, `${(sclLen / scale).toFixed(0)} mm`, 9, c.dim, 'center');

  }, [params, canvasWidth]);

  return (
    <div ref={containerRef} className="w-full border border-gray-200 rounded bg-white shadow-sm">
      <canvas ref={canvasRef} className="mx-auto block" />
    </div>
  );
};
