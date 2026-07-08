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

    const { scale, offsetY: offY, offsetZ: offZ } = getFitLayout(canvasWidth, H, params);
    const sy = (y: number) => offY + y * scale;   // real Y → canvas X
    const sz = (z: number) => offZ - z * scale;   // real Z → canvas Y
    const pos = solveKinematics(45, params);

    const c = {
      axis: '#94a3b8', dim: '#64748b', dimDash: '#cbd5e1',
      crank: '#059669', conrod: '#2563eb', rocker: '#ea580c',
      pinOfs: '#dc2626', table: '#92400e', saw: '#475569', label: '#1e293b',
    };

    const line = (y1: number, z1: number, y2: number, z2: number, color: string, w: number, dash: number[] = []) => {
      ctx.beginPath();
      if (dash.length) ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.moveTo(sy(y1), sz(z1)); ctx.lineTo(sy(y2), sz(z2));
      ctx.stroke();
      ctx.setLineDash([]);
    };
    const lbl = (y: number, z: number, str: string, size = 10, color = c.label, align: CanvasTextAlign = 'left') => {
      ctx.fillStyle = color;
      ctx.font = `500 ${size}px Inter, system-ui`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, sy(y), sz(z));
    };
    const plbl = (px: number, py: number, str: string, size = 10, color = c.label, align: CanvasTextAlign = 'left') => {
      ctx.fillStyle = color;
      ctx.font = `500 ${size}px Inter, system-ui`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(str, px, py);
    };

    // 1. Centre line (horizontal reference, Z=0)
    line(-120, 0, params.dy + 160, 0, c.axis, 0.8, [6, 4]);

    // 2. Links
    line(0, 0, pos.Ay, pos.Az, c.crank, 2.5);
    lbl(pos.Ay / 2, pos.Az / 2 + 14, `r = ${params.r}`, 10, c.crank, 'center');
    line(pos.Ay, pos.Az, pos.By, pos.Bz, c.conrod, 2.5);
    lbl((pos.Ay + pos.By) / 2, (pos.Az + pos.Bz) / 2 + 14, `l = ${params.l}`, 10, c.conrod, 'center');
    line(pos.O2y, pos.O2z, pos.Cy, pos.Cz, c.rocker, 3);
    lbl((pos.O2y + pos.Cy) / 2 + 16, (pos.O2z + pos.Cz) / 2, `O₂C = ${params.o2c}`, 10, c.rocker, 'center');
    line(pos.Cy, pos.Cz, pos.By, pos.Bz, c.pinOfs, 2.5);
    if (params.cb > 0) {
      lbl((pos.Cy + pos.By) / 2 + 16, (pos.Cz + pos.Bz) / 2, `CB = ${params.cb}`, 10, c.pinOfs, 'center');
    }

    // 3. Dimensions (pixel-space)
    const dimZpx = sz(Math.min(0, params.dz) - 30);

    // Horizontal: dy
    const o1px = sy(0);
    const o2px = sy(params.dy);
    ctx.strokeStyle = c.dim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(o1px, dimZpx); ctx.lineTo(o2px, dimZpx);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o1px, dimZpx - 4); ctx.lineTo(o1px, dimZpx + 4);
    ctx.moveTo(o2px, dimZpx - 4); ctx.lineTo(o2px, dimZpx + 4);
    ctx.stroke();
    ctx.strokeStyle = c.dimDash;
    ctx.lineWidth = 0.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(o1px, sz(0)); ctx.lineTo(o1px, dimZpx - 6);
    ctx.moveTo(o2px, sz(params.dz)); ctx.lineTo(o2px, dimZpx - 6);
    ctx.stroke();
    ctx.setLineDash([]);
    plbl((o1px + o2px) / 2, dimZpx - 12, `dy = ${params.dy}`, 10, c.dim, 'center');

    // Vertical: dz
    if (params.dz !== 0) {
      const dimYpx = sy(params.dy) + 32;
      const z0 = sz(0);
      const zdz = sz(params.dz);
      ctx.strokeStyle = c.dim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dimYpx, z0); ctx.lineTo(dimYpx, zdz);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dimYpx - 4, z0); ctx.lineTo(dimYpx + 4, z0);
      ctx.moveTo(dimYpx - 4, zdz); ctx.lineTo(dimYpx + 4, zdz);
      ctx.stroke();
      ctx.strokeStyle = c.dimDash;
      ctx.lineWidth = 0.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sy(0), z0); ctx.lineTo(dimYpx + 5, z0);
      ctx.moveTo(sy(params.dy), zdz); ctx.lineTo(dimYpx + 5, zdz);
      ctx.stroke();
      ctx.setLineDash([]);
      plbl(dimYpx + 18, (z0 + zdz) / 2, `dz = ${params.dz}`, 10, c.dim, 'center');
    }

    // 4. Table
    line(-60, params.tableZ, params.dy + 120, params.tableZ, c.table, 1.5, [6, 3]);
    const tpx = sy(params.dy + 10);
    const tpy = sz(params.tableZ + 12);
    plbl(tpx, tpy, 'TABLA', 9, c.table, 'left');

    // 5. Saw blade
    const sr = params.D / 2;
    ctx.beginPath();
    ctx.arc(sy(pos.Cy), sz(pos.Cz), sr * scale, 0, 2 * Math.PI);
    ctx.strokeStyle = c.saw;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
    ctx.fill();
    const cr = 5;
    line(pos.Cy - cr, pos.Cz, pos.Cy + cr, pos.Cz, c.saw, 1);
    line(pos.Cy, pos.Cz - cr, pos.Cy, pos.Cz + cr, c.saw, 1);
    const dang = Math.PI / 4;
    lbl(pos.Cy + sr * 0.65 * Math.cos(dang), pos.Cz + sr * 0.65 * Math.sin(dang), `ø${params.D}`, 10, c.saw, 'center');

    // 6. Joint labels (pixel-space)
    const pin = (px: number, py: number, label: string) => {
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, 2 * Math.PI);
      ctx.fillStyle = c.label;
      ctx.fill();
      plbl(px + 10, py - 10, label, 11, c.label, 'left');
    };
    pin(sy(0), sz(0), 'O₁');
    pin(sy(pos.O2y), sz(pos.O2z), 'O₂');
    pin(sy(pos.Ay), sz(pos.Az), 'A');
    pin(sy(pos.By), sz(pos.Bz), 'B');
    pin(sy(pos.Cy), sz(pos.Cz), 'C');

    // 7. O₁ reference circle
    ctx.beginPath();
    ctx.arc(sy(0), sz(0), 8, 0, 2 * Math.PI);
    ctx.strokeStyle = c.axis;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    plbl(sy(0), sz(0) + 18, 'ORIJIN', 8, c.axis, 'center');

    // 8. Scale bar
    const sclPx = canvasWidth - 110;
    const sclPy = H - 40;
    const sclLen = 80;
    ctx.strokeStyle = c.dim;
    ctx.lineWidth = 1;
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
