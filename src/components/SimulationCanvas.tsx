import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Play, Pause, RotateCcw, Sliders } from 'lucide-react';
import { KinematicParams, Point } from '../types';
import { solveKinematics, solveInverseKinematics } from '../kinematics';
import { setupSharpCanvas, getFitLayout } from '../canvas-utils';

export const SimulationCanvas: React.FC<{ params: KinematicParams, zeroPhase: number }> = ({ params, zeroPhase }) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(90); // derece/saniye
  const [ikTargetDepth, setIkTargetDepth] = useState(65); 
  const [manualAngle, setManualAngle] = useState(0); 

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);
  
  const motorAngleRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const paramsRef = useRef(params);
  const zeroPhaseRef = useRef(zeroPhase);

  // DOM referansları (Re-render'sız hızlı yazım)
  const cutDepthTextRef = useRef<HTMLDivElement>(null);
  const manualAngleTextRef = useRef<HTMLSpanElement>(null);
  const manualSliderRef = useRef<HTMLInputElement>(null);

  // Sync ref'ler
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { paramsRef.current = params; }, [params]);
  useEffect(() => { zeroPhaseRef.current = zeroPhase; }, [zeroPhase]);

  const woodCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const resetWoodRef = useRef(true);

  // Yörünge İzi Noktaları (Trace path precomputation)
  const tracePoints = useMemo(() => {
    const bPath: Point[] = [];
    const cPath: Point[] = [];
    const localPrev: Point = { x: 0, y: 0 };
    for (let a = 0; a < 360; a += 2) {
      const res = solveKinematics(a, params, localPrev);
      if (!res.error) {
        localPrev.x = res.Bx;
        localPrev.y = res.By;
        bPath.push({ x: res.Bx, y: res.By });
        cPath.push({ x: res.Cx, y: res.Cy });
      }
    }
    return { bPath, cPath };
  }, [params]);

  // Makinenin ulaşabileceği fiziksel en üst noktayı bulma
  const maxMachinePos = useMemo(() => {
    let maxCy = -Infinity;
    let maxCx = 0;
    const localPrev: Point = { x: 0, y: 0 };
    for (let a = 0; a < 360; a += 1.0) {
      const res = solveKinematics(a, params, localPrev);
      if (!res.error) {
        localPrev.x = res.Bx;
        localPrev.y = res.By;
        if (res.Cy > maxCy) {
          maxCy = res.Cy;
          maxCx = res.Cx;
        }
      }
    }
    return { maxCy, maxCx };
  }, [params]);

  // Responsive Genişlik Takibi
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setCanvasWidth(Math.floor(entry.contentRect.width));
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const sawRadius = params.D / 2;
  const woodRightEdge = params.fenceX;
  const woodLeftEdge = params.fenceX - params.woodWidth;
  
  const distLeft = Math.abs(maxMachinePos.maxCx - woodLeftEdge);
  const distRight = Math.abs(maxMachinePos.maxCx - woodRightEdge);
  const maxDist = Math.max(distLeft, distRight);

  const maxPossibleDepth = maxMachinePos.maxCy !== -Infinity ? (maxMachinePos.maxCy + sawRadius - params.tableY) : 0;
  const deltaY = (params.tableY + params.woodThickness) - maxMachinePos.maxCy;
  const minSawDiameter = deltaY > 0 ? (Math.sqrt(maxDist**2 + deltaY**2) * 2) : (maxDist * 2);

  let reqCutDepth = 0;
  let sawWarning = false;
  let capacityWarning = false;
  
  if (params.D < minSawDiameter) {
    sawWarning = true; 
  } else {
    reqCutDepth = params.woodThickness + sawRadius - Math.sqrt(sawRadius ** 2 - maxDist ** 2);
    if (reqCutDepth > maxPossibleDepth) {
      capacityWarning = true;
    }
  }

  const ikResult = solveInverseKinematics(ikTargetDepth, params, zeroPhase);

  // Animasyon ve Çizim Döngüsü
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupSharpCanvas(canvas, canvasWidth, 480);
    if (!ctx) return;

    let localPrevB = { x: 0, y: 0 };
    let frameId: number;
    let lastTime = performance.now();

    // Offscreen Ahşap Canvas Hazırlığı
    const dpr = window.devicePixelRatio || 1;
    const w = canvasWidth * dpr;
    const h = 480 * dpr;
    
    // Her parametre veya boyut değiştiğinde ahşap sıfırlamasını tetikleyelim
    resetWoodRef.current = true;

    const { scale: fScale, offsetX: fOffsetX, offsetY: fOffsetY } = getFitLayout(canvasWidth, 480, params);
    const sx = (x: number) => fOffsetX + x * fScale;
    const sy = (y: number) => fOffsetY - y * fScale;

    const renderFrame = () => {
      // Ahşap sıfırlama talebi varsa ya da canvas boyutu değiştiğinde baştan çizelim
      let wcanvas = woodCanvasRef.current;
      if (!wcanvas || wcanvas.width !== w || wcanvas.height !== h || resetWoodRef.current) {
        if (!wcanvas || wcanvas.width !== w || wcanvas.height !== h) {
          wcanvas = document.createElement('canvas');
          wcanvas.width = w;
          wcanvas.height = h;
          woodCanvasRef.current = wcanvas;
        }
        const wctx = wcanvas.getContext('2d');
        if (wctx) {
          wctx.clearRect(0, 0, w, h);
          wctx.globalCompositeOperation = 'source-over';
          
          const sxd = (x: number) => (fOffsetX + x * fScale) * dpr;
          const syd = (y: number) => (fOffsetY - y * fScale) * dpr;

          wctx.fillStyle = '#b45309'; 
          wctx.fillRect(
            sxd(woodLeftEdge), 
            syd(params.tableY + params.woodThickness), 
            params.woodWidth * fScale * dpr, 
            params.woodThickness * fScale * dpr
          );
          wctx.strokeStyle = '#78350f';
          wctx.lineWidth = 1.5 * dpr;
          wctx.strokeRect(
            sxd(woodLeftEdge), 
            syd(params.tableY + params.woodThickness), 
            params.woodWidth * fScale * dpr, 
            params.woodThickness * fScale * dpr
          );
        }
        resetWoodRef.current = false;
      }

      const pAngle = (motorAngleRef.current + zeroPhase) % 360;
      const currentPos = solveKinematics(pAngle, params, localPrevB);
      if (!currentPos.error) {
        localPrevB = { x: currentPos.Bx, y: currentPos.By };
      }

      ctx.clearRect(0, 0, canvasWidth, 480);

      if (currentPos.error) {
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 14px Inter, system-ui';
        ctx.fillText('MEKANİK KİLİTLENME! Ölçüler montaj sınırları dışındadır.', 20, 30);
        return;
      }

      // Testere talaş çıkarma maskelemesi
      const wctx = wcanvas.getContext('2d');
      if (wctx) {
        const sxd = (x: number) => (fOffsetX + x * fScale) * dpr;
        const syd = (y: number) => (fOffsetY - y * fScale) * dpr;
        
        wctx.globalCompositeOperation = 'destination-out';
        wctx.beginPath();
        wctx.arc(sxd(currentPos.Cx), syd(currentPos.Cy), sawRadius * fScale * dpr, 0, 2 * Math.PI);
        wctx.fill();
        wctx.globalCompositeOperation = 'source-over';
      }

      const drawLine = (x1: number, y1: number, x2: number, y2: number, color: string, width: number, dash: number[] = []) => {
        ctx.beginPath();
        if (dash.length > 0) ctx.setLineDash(dash);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.moveTo(sx(x1), sy(y1));
        ctx.lineTo(sx(x2), sy(y2));
        ctx.stroke();
        if (dash.length > 0) ctx.setLineDash([]);
      };

      const drawCircle = (x: number, y: number, radius: number, color: string, fill = false) => {
        ctx.beginPath();
        ctx.arc(sx(x), sy(y), radius * fScale, 0, 2 * Math.PI);
        if (fill) {
          ctx.fillStyle = color;
          ctx.fill();
        } else {
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      };

      // Yörünge trace izlerini çiz
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.2)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      tracePoints.bPath.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(sx(pt.x), sy(pt.y));
        else ctx.lineTo(sx(pt.x), sy(pt.y));
      });
      ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.beginPath();
      tracePoints.cPath.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(sx(pt.x), sy(pt.y));
        else ctx.lineTo(sx(pt.x), sy(pt.y));
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // Referans Eksenler
      drawLine(-100, 0, params.dx + 200, 0, '#334155', 1, [4, 4]);
      drawLine(-100, params.tableY, params.dx + 200, params.tableY, '#b45309', 2);
      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 11px Inter, system-ui';
      ctx.fillText('KESİM TABLASI (0 REF)', sx(10), sy(params.tableY + 12));

      // Dayama (Fence)
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx(params.fenceX), sy(params.tableY + 40), 12 * fScale, 40 * fScale);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Inter, system-ui';
      ctx.fillText('DAYAMA', sx(params.fenceX - 15), sy(params.tableY + 46));

      // Kesilmiş Ahşap Bloğu çiz
      ctx.drawImage(wcanvas, 0, 0, w, h, 0, 0, canvasWidth, 480);

      // Hedef Kesim Derinlik Çizgisi
      if (!sawWarning && !capacityWarning) {
        drawLine(woodLeftEdge - 20, params.tableY + reqCutDepth, woodRightEdge + 20, params.tableY + reqCutDepth, '#f43f5e', 1, [2, 2]);
      }

      // Slider direği (Dikey kovan kılavuzu)
      if (params.dy !== 0) {
        ctx.fillStyle = '#1e293b'; 
        const startY = Math.min(0, params.dy);
        const heightY = Math.abs(params.dy);
        ctx.fillRect(sx(params.dx - 8), sy(startY + heightY), 16 * fScale, heightY * fScale);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx(params.dx - 8), sy(startY + heightY), 16 * fScale, heightY * fScale);
      }

      // Mekanizma kollarını çiz
      drawCircle(0, 0, params.r, '#1e293b');
      drawLine(0, 0, currentPos.Ax, currentPos.Ay, '#34d399', 4); 
      drawLine(currentPos.Ax, currentPos.Ay, currentPos.Bx, currentPos.By, '#60a5fa', 4); 
      drawLine(currentPos.O2x, currentPos.O2y, currentPos.Cx, currentPos.Cy, '#fb923c', 5.5); 
      drawLine(currentPos.Cx, currentPos.Cy, currentPos.Bx, currentPos.By, '#f87171', 4.5); 

      // Mafsal Noktaları
      drawCircle(0, 0, 6, '#475569', true);
      drawCircle(currentPos.O2x, currentPos.O2y, 6, '#475569', true);
      drawCircle(currentPos.Ax, currentPos.Ay, 5, '#ef4444', true);
      drawCircle(currentPos.Bx, currentPos.By, 5, '#ef4444', true);
      drawCircle(currentPos.Cx, currentPos.Cy, 5, '#34d399', true);

      // Testere
      ctx.beginPath();
      ctx.arc(sx(currentPos.Cx), sy(currentPos.Cy), sawRadius * fScale, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)'; 
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      drawCircle(currentPos.Cx, currentPos.Cy, 2.5, '#0f172a', true);

      // Metrikleri hızlıca güncelle (re-render olmaksızın DOM'a yaz)
      const cutDepth = currentPos.Cy + sawRadius - params.tableY;
      if (cutDepthTextRef.current) {
        cutDepthTextRef.current.textContent = `${cutDepth.toFixed(1)} mm`;
      }
    };

    const animate = (time: number) => {
      if (isPlayingRef.current) {
        const dt = (time - lastTime) / 1000;
        motorAngleRef.current = (motorAngleRef.current + speedRef.current * dt) % 360;
        
        if (manualSliderRef.current) {
          manualSliderRef.current.value = String(Math.round(motorAngleRef.current));
        }
        if (manualAngleTextRef.current) {
          manualAngleTextRef.current.textContent = `${Math.round(motorAngleRef.current)}°`;
        }
      }
      lastTime = time;

      renderFrame();
      frameId = requestAnimationFrame(animate);
    };

    // İlk kareyi hemen çiz
    renderFrame();

    // Animasyon döngüsünü başlat
    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [canvasWidth, params, zeroPhase, tracePoints]);

  return (
    <div ref={containerRef} className="bg-slate-900/60 border border-slate-700/50 rounded-xl p-4 overflow-hidden backdrop-blur-md shadow-sm">
      <canvas ref={canvasRef} className="mx-auto bg-slate-950/40 rounded border border-slate-800" />
      
      {/* Metrik Gösterge Paneli */}
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3 rounded-lg text-center bg-slate-800/40 border border-slate-700/40">
          <div className="text-[10px] font-bold uppercase text-emerald-400">Anlık Dalma</div>
          <div ref={cutDepthTextRef} className="text-xl font-black text-emerald-300 mt-0.5">0.0 mm</div>
        </div>
        
        <div className={`p-3 rounded-lg text-center bg-slate-800/40 border ${capacityWarning || sawWarning ? 'border-rose-500/40' : 'border-slate-700/40'}`}>
          <div className={`text-[10px] font-bold uppercase ${capacityWarning || sawWarning ? 'text-rose-400' : 'text-amber-400'}`}>Nominal Dalma</div>
          <div className={`text-xl font-black mt-0.5 ${capacityWarning || sawWarning ? 'text-rose-300' : 'text-amber-300'}`}>
            {sawWarning ? 'HATA' : `${reqCutDepth.toFixed(1)} mm`}
          </div>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/40 p-3 rounded-lg text-center">
          <div className="text-[10px] text-indigo-400 font-bold uppercase">Maks. Dalma Ymax</div>
          <div className="text-xl font-black text-indigo-300 mt-0.5">{maxPossibleDepth.toFixed(1)} mm</div>
        </div>

        <div className={`p-3 rounded-lg text-center bg-slate-800/40 border ${sawWarning ? 'border-rose-500/40' : 'border-slate-700/40'}`}>
          <div className={`text-[10px] font-bold uppercase ${sawWarning ? 'text-rose-400' : 'text-blue-400'}`}>Min. Bıçak Çapı</div>
          <div className={`text-xl font-black mt-0.5 ${sawWarning ? 'text-rose-300' : 'text-blue-300'}`}>{minSawDiameter.toFixed(1)} mm</div>
        </div>
      </div>

      {/* Kontroller */}
      <div className="mt-4 flex flex-col md:flex-row items-center justify-between gap-4 p-3 bg-slate-800/20 border border-slate-700/40 rounded-xl">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <button 
            onClick={() => setIsPlaying(!isPlaying)} 
            className="flex-1 md:flex-initial flex justify-center items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg transition duration-200 text-sm font-bold shadow-md shadow-indigo-600/20"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />} {isPlaying ? 'Durdur' : 'Başlat'}
          </button>
          
          <button 
            onClick={() => { resetWoodRef.current = true; }} 
            className="flex-1 md:flex-initial flex justify-center items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg transition duration-200 text-sm font-bold shadow-md shadow-amber-600/20"
          >
            <RotateCcw size={16} /> Ahşabı Sıfırla
          </button>
        </div>

        {/* Dönüş Hızı Kontrolü */}
        <div className="flex items-center gap-3 w-full md:w-64">
          <span className="text-xs font-semibold text-slate-400 whitespace-nowrap">Hız:</span>
          <input 
            type="range" min="10" max="360" step="5"
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            className="flex-1 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none"
          />
          <span className="text-xs font-bold text-slate-300 w-12 text-right">{speed}°/s</span>
        </div>
      </div>

      {/* İleri Düzey Manuel Kontrol & IK */}
      <div className="mt-4 p-4 bg-slate-800/30 border border-slate-700/40 rounded-xl backdrop-blur-md">
        <h3 className="text-xs font-bold text-indigo-400 mb-3 uppercase tracking-wider flex items-center gap-2">
          <Sliders size={14} /> Manuel Kontrol ve Ters Kinematik (IK)
        </h3>
        
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2 flex flex-col justify-center">
            <div className="flex justify-between items-center text-xs font-semibold text-slate-300">
              <span>Manuel Açı (Animasyon durdurulduğunda etkindir)</span>
              <span ref={manualAngleTextRef} className="text-indigo-400 font-bold">{Math.round(manualAngle)}°</span>
            </div>
            
            <input 
              ref={manualSliderRef}
              type="range" min="0" max="359" step="1" 
              defaultValue={Math.round(manualAngle)}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setManualAngle(val);
                motorAngleRef.current = val;
              }}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none"
            />
          </div>

          <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-700/50 flex items-center gap-4">
            <div className="flex-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase">Ters Kinematik: Hedef Derinlik</label>
              <div className="flex items-center gap-2 mt-1">
                <input 
                  type="number" 
                  value={ikTargetDepth}
                  onChange={(e) => setIkTargetDepth(parseFloat(e.target.value) || 0)}
                  className="w-20 bg-slate-800 border border-slate-700 rounded px-2.5 py-1 text-sm font-semibold text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
                <span className="text-xs text-slate-300 font-medium">mm kesim için;</span>
              </div>
            </div>
            <div className="flex-1 border-l border-slate-700/80 pl-4">
              <div className="text-[10px] font-bold text-emerald-400 uppercase">Gereken Krank Açısı</div>
              {ikResult.error ? (
                <div className="text-xs font-bold text-rose-400 mt-1">{ikResult.msg}</div>
              ) : (
                <div className="text-2xl font-black text-emerald-300 mt-0.5">{ikResult.targetVirtualAngle.toFixed(1)}°</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
