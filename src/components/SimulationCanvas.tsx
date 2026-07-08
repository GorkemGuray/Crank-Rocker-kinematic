import { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { KinematicParams, Point } from '../types';
import { solveKinematics, solveInverseKinematics } from '../kinematics';
import { setupSharpCanvas, getFitLayout } from '../canvas-utils';

export const SimulationCanvas: React.FC<{ params: KinematicParams; zeroPhase: number }> = ({ params, zeroPhase }) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(90);
  const [ikTargetDepth, setIkTargetDepth] = useState(65);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);

  const motorAngleRef = useRef(0);
  const isPlayingRef = useRef(true);
  const speedRef = useRef(90);
  const paramsRef = useRef(params);
  const zeroPhaseRef = useRef(zeroPhase);
  const cutDepthTextRef = useRef<HTMLDivElement>(null);
  const woodCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const resetWoodRef = useRef(true);
  const localPrevBRef = useRef<Point>({ x: 0, y: 0 });

  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { paramsRef.current = params; }, [params]);
  useEffect(() => { zeroPhaseRef.current = zeroPhase; }, [zeroPhase]);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(([entry]) => setCanvasWidth(Math.floor(entry.contentRect.width)));
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const woodLeftEdge = params.fenceX - params.woodWidth;

  // Trace paths
  const tracePoints = useMemo(() => {
    const bPath: Point[] = [];
    const cPath: Point[] = [];
    const prev: Point = { x: 0, y: 0 };
    for (let a = 0; a < 360; a += 2) {
      const res = solveKinematics(a, params, prev);
      if (!res.error) {
        prev.x = res.Bx; prev.y = res.By;
        bPath.push({ x: res.Bx, y: res.By });
        cPath.push({ x: res.Cx, y: res.Cy });
      }
    }
    return { bPath, cPath };
  }, [params]);

  const ikResult = solveInverseKinematics(ikTargetDepth, params, zeroPhase);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupSharpCanvas(canvas, canvasWidth, 480);
    if (!ctx) return;

    let frameId: number;
    let lastTime = performance.now();
    const dpr = window.devicePixelRatio || 1;
    const w = canvasWidth * dpr;
    const h = 480 * dpr;

    resetWoodRef.current = true;

    const getLayout = () => getFitLayout(canvasWidth, 480, paramsRef.current);
    let { scale, offsetX, offsetY } = getLayout();

    const sx = (x: number) => offsetX + x * scale;
    const sy = (y: number) => offsetY - y * scale;

    const render = () => {
      const p = paramsRef.current;
      const sr = p.D / 2;
      const layout = getLayout();
      scale = layout.scale; offsetX = layout.offsetX; offsetY = layout.offsetY;

      // Rebuild wood canvas if needed
      if (!woodCanvasRef.current || woodCanvasRef.current.width !== w || woodCanvasRef.current.height !== h || resetWoodRef.current) {
        if (!woodCanvasRef.current || woodCanvasRef.current.width !== w || woodCanvasRef.current.height !== h) {
          const wc = document.createElement('canvas');
          wc.width = w; wc.height = h;
          woodCanvasRef.current = wc;
        }
        const wctx = woodCanvasRef.current.getContext('2d')!;
        wctx.clearRect(0, 0, w, h);
        const sxd = (x: number) => (offsetX + x * scale) * dpr;
        const syd = (y: number) => (offsetY - y * scale) * dpr;
        wctx.fillStyle = '#b45309';
        wctx.fillRect(sxd(woodLeftEdge), syd(p.tableY + p.woodThickness), p.woodWidth * scale * dpr, p.woodThickness * scale * dpr);
        wctx.strokeStyle = '#78350f';
        wctx.lineWidth = 1.5 * dpr;
        wctx.strokeRect(sxd(woodLeftEdge), syd(p.tableY + p.woodThickness), p.woodWidth * scale * dpr, p.woodThickness * scale * dpr);
        resetWoodRef.current = false;
      }

      const angle = (motorAngleRef.current + zeroPhaseRef.current) % 360;
      const pos = solveKinematics(angle, p, localPrevBRef.current);
      if (!pos.error) localPrevBRef.current = { x: pos.Bx, y: pos.By };

      ctx.clearRect(0, 0, canvasWidth, 480);

      if (pos.error) {
        ctx.fillStyle = '#ef4444';
        ctx.font = '14px Inter, system-ui';
        ctx.fillText('Mekanik kilitlenme!', 20, 30);
        return;
      }

      // Cut wood
      const wctx = woodCanvasRef.current.getContext('2d')!;
      const sxd = (x: number) => (offsetX + x * scale) * dpr;
      const syd = (y: number) => (offsetY - y * scale) * dpr;
      wctx.globalCompositeOperation = 'destination-out';
      wctx.beginPath();
      wctx.arc(sxd(pos.Cx), syd(pos.Cy), sr * scale * dpr, 0, 2 * Math.PI);
      wctx.fill();
      wctx.globalCompositeOperation = 'source-over';

      // Trace paths
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      tracePoints.bPath.forEach((pt, i) => i === 0 ? ctx.moveTo(sx(pt.x), sy(pt.y)) : ctx.lineTo(sx(pt.x), sy(pt.y)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.15)';
      ctx.beginPath();
      tracePoints.cPath.forEach((pt, i) => i === 0 ? ctx.moveTo(sx(pt.x), sy(pt.y)) : ctx.lineTo(sx(pt.x), sy(pt.y)));
      ctx.stroke();
      ctx.setLineDash([]);

      // Table & fence
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx(-100), sy(0)); ctx.lineTo(sx(p.dx + 200), sy(0));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx(-100), sy(p.tableY)); ctx.lineTo(sx(p.dx + 200), sy(p.tableY));
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.fillRect(sx(p.fenceX), sy(p.tableY + 40), 10 * scale, 30 * scale);

      // Wood
      ctx.drawImage(woodCanvasRef.current, 0, 0, w, h, 0, 0, canvasWidth, 480);

      // Slider guide
      if (p.dy !== 0) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sx(p.dx - 6), sy(Math.min(0, p.dy) + Math.abs(p.dy)), 12 * scale, Math.abs(p.dy) * scale);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx(p.dx - 6), sy(Math.min(0, p.dy) + Math.abs(p.dy)), 12 * scale, Math.abs(p.dy) * scale);
      }

      // Links
      const dl = (x1: number, y1: number, x2: number, y2: number, color: string, width: number) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.moveTo(sx(x1), sy(y1)); ctx.lineTo(sx(x2), sy(y2));
        ctx.stroke();
      };
      dl(0, 0, pos.Ax, pos.Ay, '#34d399', 3);
      dl(pos.Ax, pos.Ay, pos.Bx, pos.By, '#60a5fa', 3);
      dl(pos.O2x, pos.O2y, pos.Cx, pos.Cy, '#fb923c', 4);
      dl(pos.Cx, pos.Cy, pos.Bx, pos.By, '#f87171', 3);

      const dc = (x: number, y: number, r: number, color: string, fill = false) => {
        ctx.beginPath();
        ctx.arc(sx(x), sy(y), r, 0, 2 * Math.PI);
        if (fill) { ctx.fillStyle = color; ctx.fill(); }
        else { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke(); }
      };
      dc(0, 0, 5, '#475569', true);
      dc(pos.O2x, pos.O2y, 5, '#475569', true);
      dc(pos.Ax, pos.Ay, 4, '#ef4444', true);
      dc(pos.Bx, pos.By, 4, '#ef4444', true);
      dc(pos.Cx, pos.Cy, 4, '#34d399', true);

      // Saw
      ctx.beginPath();
      ctx.arc(sx(pos.Cx), sy(pos.Cy), sr * scale, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.15)';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // centre cross
      const cr = 4 * scale;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx(pos.Cx - cr), sy(pos.Cy)); ctx.lineTo(sx(pos.Cx + cr), sy(pos.Cy));
      ctx.moveTo(sx(pos.Cx), sy(pos.Cy - cr)); ctx.lineTo(sx(pos.Cx), sy(pos.Cy + cr));
      ctx.stroke();
      // diameter label at 45°
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 10px Inter, system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const dang = Math.PI / 4;
      ctx.fillText(`ø${p.D}`, sx(pos.Cx + sr * 0.6 * Math.cos(dang)), sy(pos.Cy + sr * 0.6 * Math.sin(dang)));

      const cutDepth = pos.Cy + sr - p.tableY;
      if (cutDepthTextRef.current) cutDepthTextRef.current.textContent = `${cutDepth.toFixed(1)} mm`;
    };

    const animate = (time: number) => {
      if (isPlayingRef.current) {
        const dt = (time - lastTime) / 1000;
        motorAngleRef.current = (motorAngleRef.current + speedRef.current * dt) % 360;
      }
      lastTime = time;
      render();
      frameId = requestAnimationFrame(animate);
    };

    render();
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [canvasWidth, params, zeroPhase, tracePoints, woodLeftEdge]);

  return (
    <div ref={containerRef} className="border border-gray-200 rounded bg-gray-50 p-2">
      <canvas ref={canvasRef} className="mx-auto block bg-white rounded" />

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex items-center gap-1 px-3 py-1.5 rounded border border-gray-300 bg-gray-100 hover:bg-gray-200 text-xs text-gray-700 transition"
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            {isPlaying ? 'Durdur' : 'Baslat'}
          </button>
          <button
            onClick={() => { resetWoodRef.current = true; }}
            className="p-1.5 rounded border border-gray-300 bg-gray-100 hover:bg-gray-200 text-gray-500 transition"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-500">
          <span>Hiz</span>
          <input
            type="range" min="10" max="360" step="5"
            value={speed}
            onChange={e => setSpeed(parseFloat(e.target.value))}
            className="w-20 h-1 bg-gray-300 rounded appearance-none cursor-pointer accent-indigo-500"
          />
          <span className="text-gray-600 w-10 text-right">{speed}°/s</span>
        </div>

        <div className="text-xs text-gray-500">
          Dalma: <span ref={cutDepthTextRef} className="text-gray-800 font-medium">0.0 mm</span>
        </div>
      </div>

      {/* IK section */}
      <div className="mt-3 pt-3 border-t border-gray-200 flex items-center gap-4 text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <span>IK Hedef:</span>
          <input
            type="number"
            value={ikTargetDepth}
            onChange={e => setIkTargetDepth(parseFloat(e.target.value) || 0)}
            className="w-16 bg-white border border-gray-300 rounded px-2 py-1 text-gray-800 text-xs"
          />
          <span>mm</span>
        </div>
        <div>
          Acı: {ikResult.error ? (
            <span className="text-rose-400">{ikResult.msg}</span>
          ) : (
            <span className="text-emerald-400 font-medium">{ikResult.targetVirtualAngle.toFixed(1)}°</span>
          )}
        </div>
      </div>
    </div>
  );
};
