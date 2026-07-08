import { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { KinematicParams, Point } from '../types';
import { solveKinematics, solveInverseKinematics } from '../kinematics';
import { setupSharpCanvas, getFitLayout } from '../canvas-utils';

export const SimulationCanvas: React.FC<{ params: KinematicParams; zeroPhase: number }> = ({ params, zeroPhase }) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(90);
  const [parkDepth, setParkDepth] = useState(-5);     // bekleme (tabla alti)
  const [cutDepth, setCutDepth] = useState(65);       // kesim derinligi
  const [motorOffset, setMotorOffset] = useState(0);  // kullanici ± offset [°]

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
  const localPrevBRef = useRef<Point>({ y: 0, z: 0 });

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

  const woodLeftY = params.fenceY - params.woodWidth; // fenceY - width → left edge in Y

  const tracePoints = useMemo(() => {
    const bPath: Point[] = [];
    const cPath: Point[] = [];
    const prev: Point = { y: 0, z: 0 };
    for (let a = 0; a < 360; a += 2) {
      const res = solveKinematics(a, params, prev);
      if (!res.error) {
        prev.y = res.By; prev.z = res.Bz;
        bPath.push({ y: res.By, z: res.Bz });
        cPath.push({ y: res.Cy, z: res.Cz });
      }
    }
    return { bPath, cPath };
  }, [params]);

  const cutResult = solveInverseKinematics(cutDepth, params, zeroPhase);
  const parkResult = solveInverseKinematics(parkDepth, params, zeroPhase);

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
    let { scale, offsetY: offY, offsetZ: offZ } = getLayout();

    const sy = (y: number) => offY + y * scale;
    const sz = (z: number) => offZ - z * scale;

    const render = () => {
      const p = paramsRef.current;
      const sr = p.D / 2;
      const layout = getLayout();
      scale = layout.scale; offY = layout.offsetY; offZ = layout.offsetZ;

      // Wood offscreen canvas
      if (!woodCanvasRef.current || woodCanvasRef.current.width !== w || woodCanvasRef.current.height !== h || resetWoodRef.current) {
        if (!woodCanvasRef.current || woodCanvasRef.current.width !== w || woodCanvasRef.current.height !== h) {
          const wc = document.createElement('canvas');
          wc.width = w; wc.height = h;
          woodCanvasRef.current = wc;
        }
        const wctx = woodCanvasRef.current.getContext('2d')!;
        wctx.clearRect(0, 0, w, h);
        const syd = (y: number) => (offY + y * scale) * dpr;
        const szd = (z: number) => (offZ - z * scale) * dpr;
        wctx.fillStyle = '#b45309';
        wctx.fillRect(syd(woodLeftY), szd(p.tableZ + p.woodThickness), p.woodWidth * scale * dpr, p.woodThickness * scale * dpr);
        wctx.strokeStyle = '#78350f';
        wctx.lineWidth = 1.5 * dpr;
        wctx.strokeRect(syd(woodLeftY), szd(p.tableZ + p.woodThickness), p.woodWidth * scale * dpr, p.woodThickness * scale * dpr);
        resetWoodRef.current = false;
      }

      const angle = (motorAngleRef.current + zeroPhaseRef.current) % 360;
      const pos = solveKinematics(angle, p, localPrevBRef.current);
      if (!pos.error) localPrevBRef.current = { y: pos.By, z: pos.Bz };

      ctx.clearRect(0, 0, canvasWidth, 480);

      if (pos.error) {
        ctx.fillStyle = '#ef4444';
        ctx.font = '14px Inter, system-ui';
        ctx.fillText('Mekanik kilitlenme!', 20, 30);
        return;
      }

      // Cut wood
      const wctx = woodCanvasRef.current.getContext('2d')!;
      const syd = (y: number) => (offY + y * scale) * dpr;
      const szd = (z: number) => (offZ - z * scale) * dpr;
      wctx.globalCompositeOperation = 'destination-out';
      wctx.beginPath();
      wctx.arc(syd(pos.Cy), szd(pos.Cz), sr * scale * dpr, 0, 2 * Math.PI);
      wctx.fill();
      wctx.globalCompositeOperation = 'source-over';

      // Trace paths
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      tracePoints.bPath.forEach((pt, i) => i === 0 ? ctx.moveTo(sy(pt.y), sz(pt.z)) : ctx.lineTo(sy(pt.y), sz(pt.z)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.15)';
      ctx.beginPath();
      tracePoints.cPath.forEach((pt, i) => i === 0 ? ctx.moveTo(sy(pt.y), sz(pt.z)) : ctx.lineTo(sy(pt.y), sz(pt.z)));
      ctx.stroke();
      ctx.setLineDash([]);

      // Reference Z=0 axis
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sy(-100), sz(0)); ctx.lineTo(sy(p.dy + 200), sz(0));
      ctx.stroke();
      ctx.setLineDash([]);

      // Table
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sy(-100), sz(p.tableZ)); ctx.lineTo(sy(p.dy + 200), sz(p.tableZ));
      ctx.stroke();

      // Fence
      ctx.fillStyle = '#475569';
      ctx.fillRect(sy(p.fenceY), sz(p.tableZ + 40), 10 * scale, 30 * scale);

      // Wood image
      ctx.drawImage(woodCanvasRef.current, 0, 0, w, h, 0, 0, canvasWidth, 480);

      // Slider guide
      if (p.dz !== 0) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(sy(p.dy - 6), sz(Math.min(0, p.dz) + Math.abs(p.dz)), 12 * scale, Math.abs(p.dz) * scale);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.strokeRect(sy(p.dy - 6), sz(Math.min(0, p.dz) + Math.abs(p.dz)), 12 * scale, Math.abs(p.dz) * scale);
      }

      // Links
      const dl = (y1: number, z1: number, y2: number, z2: number, color: string, width: number) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.moveTo(sy(y1), sz(z1)); ctx.lineTo(sy(y2), sz(z2));
        ctx.stroke();
      };
      dl(0, 0, pos.Ay, pos.Az, '#34d399', 3);
      dl(pos.Ay, pos.Az, pos.By, pos.Bz, '#60a5fa', 3);
      dl(pos.O2y, pos.O2z, pos.Cy, pos.Cz, '#fb923c', 4);
      dl(pos.Cy, pos.Cz, pos.By, pos.Bz, '#f87171', 3);

      // Joints
      const dc = (y: number, z: number, r: number, color: string, fill = false) => {
        ctx.beginPath();
        ctx.arc(sy(y), sz(z), r, 0, 2 * Math.PI);
        if (fill) { ctx.fillStyle = color; ctx.fill(); }
        else { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke(); }
      };
      dc(0, 0, 5, '#475569', true);
      dc(pos.O2y, pos.O2z, 5, '#475569', true);
      dc(pos.Ay, pos.Az, 4, '#ef4444', true);
      dc(pos.By, pos.Bz, 4, '#ef4444', true);
      dc(pos.Cy, pos.Cz, 4, '#34d399', true);

      // Saw
      ctx.beginPath();
      ctx.arc(sy(pos.Cy), sz(pos.Cz), sr * scale, 0, 2 * Math.PI);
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
      ctx.moveTo(sy(pos.Cy - cr), sz(pos.Cz)); ctx.lineTo(sy(pos.Cy + cr), sz(pos.Cz));
      ctx.moveTo(sy(pos.Cy), sz(pos.Cz - cr)); ctx.lineTo(sy(pos.Cy), sz(pos.Cz + cr));
      ctx.stroke();
      // diameter label
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 10px Inter, system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const dang = Math.PI / 4;
      ctx.fillText(`ø${p.D}`, sy(pos.Cy + sr * 0.6 * Math.cos(dang)), sz(pos.Cz + sr * 0.6 * Math.sin(dang)));

      const cutDepth = pos.Cz + sr - p.tableZ;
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
  }, [canvasWidth, params, zeroPhase, tracePoints, woodLeftY]);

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

      <div className="mt-3 pt-3 border-t border-gray-200 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-gray-500">

        <div className="flex items-center gap-2">
          <span>Bekleme (park):</span>
          <input
            type="number"
            value={parkDepth}
            onChange={e => setParkDepth(parseFloat(e.target.value) || 0)}
            className="w-16 bg-white border border-gray-300 rounded px-2 py-1 text-gray-800 text-xs"
          />
          <span>mm</span>
        </div>

        <div className="flex items-center gap-2">
          <span>Kesim:</span>
          <input
            type="number"
            value={cutDepth}
            onChange={e => setCutDepth(parseFloat(e.target.value) || 0)}
            className="w-16 bg-white border border-gray-300 rounded px-2 py-1 text-gray-800 text-xs"
          />
          <span>mm</span>
        </div>

        <div className="flex items-center gap-2">
          <span>Motor Offset:</span>
          <input
            type="number"
            value={motorOffset}
            onChange={e => setMotorOffset(parseFloat(e.target.value) || 0)}
            className="w-16 bg-white border border-gray-300 rounded px-2 py-1 text-gray-800 text-xs"
          />
          <span>°</span>
        </div>

        <div className="border-l border-gray-300 pl-4 space-y-0.5">
          {parkResult.error || cutResult.error ? (
            <span className="text-rose-500">Hata: Fiziksel limit asildi</span>
          ) : (
            <>
              <div>
                <span className="text-gray-400">Bekleme Açısı: </span>
                <span className="text-indigo-600 font-semibold">{(parkResult.targetVirtualAngle + motorOffset).toFixed(1)}°</span>
              </div>
              <div>
                <span className="text-gray-400">Kesim Açısı: </span>
                <span className="text-indigo-600 font-semibold">{(cutResult.targetVirtualAngle + motorOffset).toFixed(1)}°</span>
              </div>
              <div className="border-t border-gray-200 pt-0.5 mt-0.5">
                <span className="font-medium text-gray-600">Sürüş Açısı (fark): </span>
                <span className="text-indigo-600 font-bold text-sm">{(cutResult.targetVirtualAngle - parkResult.targetVirtualAngle).toFixed(1)}°</span>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
};
