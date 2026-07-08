import { useState, useEffect, useRef } from 'react';
import { KinematicParams, Point } from '../types';
import { solveKinematics } from '../kinematics';
import { setupSharpCanvas } from '../canvas-utils';

export const StrokeDiagramCanvas: React.FC<{ params: KinematicParams }> = ({ params }) => {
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

    const points: { angle: number; cutDepth: number }[] = [];
    let minCy = Infinity, maxCy = -Infinity;
    const prev: Point = { x: 0, y: 0 };

    for (let a = 0; a <= 360; a += 1) {
      const res = solveKinematics(a, params, prev);
      if (!res.error) {
        prev.x = res.Bx; prev.y = res.By;
        const cd = res.Cy + params.D / 2 - params.tableY;
        points.push({ angle: a, cutDepth: cd });
        if (res.Cy < minCy) minCy = res.Cy;
        if (res.Cy > maxCy) maxCy = res.Cy;
      }
    }

    const height = 240;
    const ctx = setupSharpCanvas(canvas, canvasWidth, height);
    if (!ctx) return;
    ctx.clearRect(0, 0, canvasWidth, height);

    const pl = 50, pr = 20, pt = 20, pb = 30;
    const gw = canvasWidth - pl - pr;
    const gh = height - pt - pb;

    // Axes
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pl, pt); ctx.lineTo(pl, height - pb); ctx.lineTo(canvasWidth - pr, height - pb);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px Inter, system-ui';
    ctx.textAlign = 'center';
    for (let v = 0; v <= 360; v += 60) {
      const px = pl + (v / 360) * gw;
      ctx.fillText(`${v}°`, px, height - pb + 12);
      ctx.beginPath(); ctx.moveTo(px, height - pb); ctx.lineTo(px, height - pb + 4); ctx.stroke();
    }

    const sr = params.D / 2;
    const minDepth = minCy + sr - params.tableY;
    const maxDepth = maxCy + sr - params.tableY;
    const rMin = Math.min(0, minDepth - 5);
    const rMax = Math.max(maxDepth + 5, params.woodThickness + 5);
    const span = rMax - rMin;

    ctx.textAlign = 'right';
    for (let i = 0; i <= 6; i++) {
      const d = rMin + (span / 6) * i;
      const py = height - pb - (i / 6) * gh;
      ctx.fillText(`${Math.round(d)} mm`, pl - 6, py + 3);
      ctx.beginPath(); ctx.moveTo(pl - 4, py); ctx.lineTo(pl, py); ctx.stroke();
    }

    // Wood boundary
    const wy = height - pb - ((params.woodThickness - rMin) / span) * gh;
    if (wy >= pt && wy <= height - pb) {
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.4)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(pl, wy); ctx.lineTo(canvasWidth - pr, wy); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Table reference
    const ty = height - pb - ((0 - rMin) / span) * gh;
    if (ty >= pt && ty <= height - pb) {
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.5)';
      ctx.beginPath(); ctx.moveTo(pl, ty); ctx.lineTo(canvasWidth - pr, ty); ctx.stroke();
    }

    // Curve
    if (points.length > 0) {
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((p, i) => {
        const px = pl + (p.angle / 360) * gw;
        const py = height - pb - ((p.cutDepth - rMin) / span) * gh;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }, [params, canvasWidth]);

  return (
    <div ref={containerRef} className="w-full border border-gray-200 rounded bg-gray-50 p-2">
      <canvas ref={canvasRef} className="w-full block" />
    </div>
  );
};
