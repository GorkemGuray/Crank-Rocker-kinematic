import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Settings, Play, Pause, Code, PenTool, LayoutTemplate, ChevronDown, ChevronUp, Sliders, RotateCcw, Download } from 'lucide-react';

// ==========================================
// 1. TIP TANIMLAMALARI (TypeScript Interfaces)
// ==========================================
export interface KinematicParams {
  r: number;
  l: number;
  dx: number;
  dy: number;
  o2c: number;
  cb: number;
  alpha: number;
  D: number;
  tableY: number;
  woodThickness: number;
  woodWidth: number;
  fenceX: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface KinematicResult {
  Ax: number;
  Ay: number;
  O2x: number;
  O2y: number;
  Bx: number;
  By: number;
  Cx: number;
  Cy: number;
  error: boolean;
}

export interface IKResult {
  error: boolean;
  msg?: string;
  targetVirtualAngle: number;
  anglePhysical1: number;
}

// ==========================================
// 2. KİNEMATİK ÇÖZÜCÜ
// ==========================================
const solveKinematics = (angleDeg: number, params: KinematicParams, prevB?: Point | null): KinematicResult => {
  const rad = (angleDeg * Math.PI) / 180;
  const alphaRad = (params.alpha * Math.PI) / 180;

  const Ax = params.r * Math.cos(rad);
  const Ay = params.r * Math.sin(rad);

  const O2x = params.dx;
  const O2y = params.dy;

  const O2B_len = Math.sqrt(
    params.o2c ** 2 + 
    params.cb ** 2 - 
    2 * params.o2c * params.cb * Math.cos(Math.PI - alphaRad)
  );
  
  let betaRad = 0;
  if (O2B_len > 0) {
    betaRad = Math.acos(
      Math.max(-1, Math.min(1, (params.o2c ** 2 + O2B_len ** 2 - params.cb ** 2) / (2 * params.o2c * O2B_len)))
    );
  }

  const d = Math.sqrt((O2x - Ax) ** 2 + (O2y - Ay) ** 2);
  let Bx = 0, By = 0, Cx = 0, Cy = 0, error = false;

  if (d < 0.001 || d > params.l + O2B_len || d < Math.abs(params.l - O2B_len)) {
    error = true;
  } else {
    const a = (params.l ** 2 - O2B_len ** 2 + d ** 2) / (2 * d);
    const h = Math.sqrt(Math.max(0, params.l ** 2 - a ** 2));
    
    const P2x = Ax + (a / d) * (O2x - Ax);
    const P2y = Ay + (a / d) * (O2y - Ay);

    const B1x = P2x - (h / d) * (O2y - Ay);
    const B1y = P2y + (h / d) * (O2x - Ax);
    
    const B2x = P2x + (h / d) * (O2y - Ay);
    const B2y = P2y - (h / d) * (O2x - Ax);

    if (prevB && prevB.x !== undefined && prevB.y !== undefined) {
      const dist1 = Math.hypot(B1x - prevB.x, B1y - prevB.y);
      const dist2 = Math.hypot(B2x - prevB.x, B2y - prevB.y);
      if (dist1 <= dist2) {
        Bx = B1x; By = B1y;
      } else {
        Bx = B2x; By = B2y;
      }
    } else {
      Bx = B1x; By = B1y; 
    }

    const thetaB = Math.atan2(By - O2y, Bx - O2x);
    const thetaC = thetaB - betaRad; 

    Cx = O2x + params.o2c * Math.cos(thetaC);
    Cy = O2y + params.o2c * Math.sin(thetaC);
  }

  return { Ax, Ay, O2x, O2y, Bx, By, Cx, Cy, error };
};

const findZeroPhase = (params: KinematicParams): number => {
  let minCy = Infinity;
  let minAngle = 0;
  const localPrevB: Point = { x: 0, y: 0 };
  
  // Hız optimizasyonu için başlangıçta 1 derecelik adımlarla kaba tarama
  for (let a = 0; a < 360; a += 1.0) { 
    const res = solveKinematics(a, params, localPrevB);
    if (!res.error) {
      localPrevB.x = res.Bx;
      localPrevB.y = res.By;
      if (res.Cy < minCy) {
        minCy = res.Cy;
        minAngle = a;
      }
    }
  }
  
  // İkinci hassas tarama öncesi localPrevB'yi başlangıç açısı için hesaplayıp güncelleyelim
  const startAngle = (minAngle - 2 + 360) % 360;
  const initRes = solveKinematics(startAngle, params);
  if (!initRes.error) {
    localPrevB.x = initRes.Bx;
    localPrevB.y = initRes.By;
  }
  
  // Tespit edilen bölgenin etrafında hassas tarama (0.1 derece)
  for (let a = minAngle - 2; a < minAngle + 2; a += 0.1) {
    const angleNorm = (a + 360) % 360;
    const res = solveKinematics(angleNorm, params, localPrevB);
    if (!res.error) {
      localPrevB.x = res.Bx;
      localPrevB.y = res.By;
      if (res.Cy < minCy) {
        minCy = res.Cy;
        minAngle = angleNorm;
      }
    }
  }
  return minAngle;
};

const solveInverseKinematics = (targetDepth: number, params: KinematicParams, zeroPhase: number): IKResult => {
  const sawRadius = params.D / 2;
  const targetCy = params.tableY + targetDepth - sawRadius;
  
  const sinThetaC = (targetCy - params.dy) / params.o2c;
  if (Math.abs(sinThetaC) > 1) return { error: true, msg: "Fiziksel limit aşıldı!", targetVirtualAngle: 0, anglePhysical1: 0 };
  const thetaC = Math.PI - Math.asin(sinThetaC); 
  
  const alphaRad = (params.alpha * Math.PI) / 180;
  const O2B_len = Math.sqrt(params.o2c**2 + params.cb**2 - 2*params.o2c*params.cb*Math.cos(Math.PI - alphaRad));
  let betaRad = 0;
  if (O2B_len > 0) {
    betaRad = Math.acos(Math.max(-1, Math.min(1, (params.o2c**2 + O2B_len**2 - params.cb**2) / (2 * params.o2c * O2B_len))));
  }
  const thetaB = thetaC + betaRad;
  const Bx = params.dx + O2B_len * Math.cos(thetaB);
  const By = params.dy + O2B_len * Math.sin(thetaB);

  const distO1B = Math.sqrt(Bx**2 + By**2);
  if (distO1B > params.r + params.l || distO1B < Math.abs(params.r - params.l)) {
    return { error: true, msg: "Biyel kolu yetişemiyor!", targetVirtualAngle: 0, anglePhysical1: 0 };
  }

  const gamma = Math.acos(Math.max(-1, Math.min(1, (params.r**2 + distO1B**2 - params.l**2) / (2 * params.r * distO1B))));
  const phi = Math.atan2(By, Bx);
  
  const anglePhysical1 = ((phi - gamma) * 180 / Math.PI + 360) % 360;
  
  const valRes = solveKinematics(anglePhysical1, params, {x: Bx, y: By});
  
  // Açı hassasiyetine göre göreli tolerans
  const relativeTolerance = Math.max(0.1, params.r * 0.002);
  if (valRes.error || Math.abs(valRes.Cy - targetCy) > relativeTolerance) {
     return { error: true, msg: "IK doğrulama hatası (Tolerans dışı)!", targetVirtualAngle: 0, anglePhysical1: 0 };
  }

  const targetVirtualAngle = (anglePhysical1 - zeroPhase + 360) % 360;
  return { error: false, targetVirtualAngle, anglePhysical1 };
};

// ==========================================
// 3. CANVAS VE YERLEŞİM YARDIMCILARI
// ==========================================
const setupSharpCanvas = (canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.scale(dpr, dpr);
  return ctx;
};

// Mekanizmayı ekrana sığdırmak için dinamik ölçek ve ofset hesabı
const getFitLayout = (w: number, h: number, params: KinematicParams) => {
  const sawRadius = params.D / 2;
  const minX = -120;
  const maxX = Math.max(params.dx + sawRadius + 100, 450);
  const minY = Math.min(-50, params.dy - 120, params.tableY - 80);
  const maxY = Math.max(params.dy + params.o2c + sawRadius + 100, 520);

  const spanX = maxX - minX;
  const spanY = maxY - minY;

  const padding = 32;
  const scaleX = (w - padding * 2) / spanX;
  const scaleY = (h - padding * 2) / spanY;
  const scale = Math.min(scaleX, scaleY, 1.1);

  const offsetX = padding - minX * scale;
  const offsetY = h - padding + minY * scale;

  return { scale, offsetX, offsetY };
};

// ==========================================
// 4. UI BİLEŞENLERİ
// ==========================================
interface InputFieldProps {
  label: string;
  name: keyof KinematicParams;
  value: number | '';
  step?: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const InputField: React.FC<InputFieldProps> = ({ label, name, value, step = 1, onChange }) => (
  <div className="flex flex-col bg-slate-800/30 p-2.5 rounded-lg border border-slate-700/40 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all duration-300">
    <label className="text-[10px] text-slate-400 font-semibold mb-1 uppercase tracking-wider">{label}</label>
    <input 
      type="number" 
      name={name} 
      value={value} 
      step={step}
      onChange={onChange}
      className="w-full bg-slate-900/60 border border-slate-700/50 rounded px-2 py-1 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition"
    />
  </div>
);

// TEKNİK ŞEMA CANVAS
const BlueprintCanvas: React.FC<{ params: KinematicParams }> = ({ params }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupSharpCanvas(canvas, canvasWidth, 480);
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, 480);
    const { scale, offsetX, offsetY } = getFitLayout(canvasWidth, 480, params);
    
    const sx = (x: number) => offsetX + x * scale;
    const sy = (y: number) => offsetY - y * scale; 

    const staticPos = solveKinematics(45, params);
    
    const drawLine = (x1: number, y1: number, x2: number, y2: number, color = '#475569', width = 2, dash: number[] = []) => {
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.moveTo(sx(x1), sy(y1));
      ctx.lineTo(sx(x2), sy(y2));
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const drawPoint = (x: number, y: number, label: string, color = '#f43f5e') => {
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), 5, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 12px Inter, system-ui';
      ctx.fillText(label, sx(x) + 8, sy(y) - 8);
    };

    const drawDimension = (x1: number, y1: number, x2: number, y2: number, text: string, offset: { x: number, y: number }) => {
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      ctx.fillStyle = '#818cf8';
      ctx.font = '10px Inter, system-ui';
      ctx.fillText(text, sx(cx) + offset.x, sy(cy) + offset.y);
    };

    // Referans Eksenler
    drawLine(-100, 0, params.dx + 150, 0, '#334155', 1, [4, 4]);
    
    // Bağlantı Kolları
    drawLine(0, 0, staticPos.Ax, staticPos.Ay, '#34d399', 3);
    drawDimension(0, 0, staticPos.Ax, staticPos.Ay, `r = ${params.r}mm`, {x: -30, y: -8});
    
    drawLine(staticPos.Ax, staticPos.Ay, staticPos.Bx, staticPos.By, '#fbbf24', 3);
    drawDimension(staticPos.Ax, staticPos.Ay, staticPos.Bx, staticPos.By, `l = ${params.l}mm`, {x: 0, y: -12});
    
    drawLine(staticPos.O2x, staticPos.O2y, staticPos.Cx, staticPos.Cy, '#fb923c', 4);
    drawDimension(staticPos.O2x, staticPos.O2y, staticPos.Cx, staticPos.Cy, `O2C = ${params.o2c}mm`, {x: 15, y: 0});
    
    drawLine(staticPos.Cx, staticPos.Cy, staticPos.Bx, staticPos.By, '#f87171', 4);
    if(params.cb > 0) {
      drawDimension(staticPos.Cx, staticPos.Cy, staticPos.Bx, staticPos.By, `CB = ${params.cb}mm`, {x: 10, y: -8});
    }

    // Yatay Mesafe dx Ölçüsü
    const baseLineY = Math.min(0, params.dy) - 30;
    drawLine(0, baseLineY, params.dx, baseLineY, '#94a3b8', 1);
    drawDimension(0, baseLineY, params.dx, baseLineY, `dx = ${params.dx}mm`, {x: -30, y: -8});
    drawLine(0, 0, 0, baseLineY - 5, '#475569', 1, [2,2]);
    drawLine(params.dx, params.dy, params.dx, baseLineY - 5, '#475569', 1, [2,2]);

    // Dikey Mesafe dy Ölçüsü
    if (params.dy !== 0) {
      const offsetDx = params.dx + 30; 
      drawLine(offsetDx, 0, offsetDx, params.dy, '#94a3b8', 1);
      drawDimension(offsetDx, 0, offsetDx, params.dy, `dy = ${params.dy}mm`, {x: 8, y: 0});
      drawLine(0, 0, offsetDx + 5, 0, '#475569', 1, [2,2]); 
      drawLine(params.dx, params.dy, offsetDx + 5, params.dy, '#475569', 1, [2,2]); 
    }

    // Kesim Tablası
    drawLine(-50, params.tableY, params.dx + 100, params.tableY, '#b45309', 2, [8, 4]);
    drawDimension(0, params.tableY, 150, params.tableY, `Tabla = ${params.tableY}mm`, {x: 0, y: -8});

    // Testere Gövdesi
    ctx.beginPath();
    ctx.arc(sx(staticPos.Cx), sy(staticPos.Cy), params.D/2 * scale, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    drawDimension(staticPos.Cx, staticPos.Cy, staticPos.Cx + params.D/2, staticPos.Cy, `D=${params.D}`, {x: 10, y: 12});

    // Joint Noktaları
    drawPoint(0, 0, 'O1');
    drawPoint(staticPos.O2x, staticPos.O2y, 'O2');
    drawPoint(staticPos.Ax, staticPos.Ay, 'A');
    drawPoint(staticPos.Bx, staticPos.By, 'B');
    drawPoint(staticPos.Cx, staticPos.Cy, 'C');
  }, [params, canvasWidth]);

  return (
    <div ref={containerRef} className="w-full bg-slate-900/60 border border-slate-700/50 rounded-xl p-4 overflow-hidden backdrop-blur-md">
      <canvas ref={canvasRef} className="mx-auto block" />
    </div>
  );
};

// SİMÜLASYON CANVAS
const SimulationCanvas: React.FC<{ params: KinematicParams, zeroPhase: number }> = ({ params, zeroPhase }) => {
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
  const woodCenter = woodLeftEdge + params.woodWidth / 2;
  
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
    
    let wcanvas = woodCanvasRef.current;
    if (!wcanvas || wcanvas.width !== w || wcanvas.height !== h || resetWoodRef.current) {
      wcanvas = document.createElement('canvas');
      wcanvas.width = w;
      wcanvas.height = h;
      woodCanvasRef.current = wcanvas;
      resetWoodRef.current = false;
      
      const wctx = wcanvas.getContext('2d');
      if (wctx) {
        const { scale: fScale, offsetX: fOffsetX, offsetY: fOffsetY } = getFitLayout(canvasWidth, 480, params);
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
    }

    const { scale: fScale, offsetX: fOffsetX, offsetY: fOffsetY } = getFitLayout(canvasWidth, 480, params);
    const sx = (x: number) => fOffsetX + x * fScale;
    const sy = (y: number) => fOffsetY - y * fScale;

    const renderFrame = () => {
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

      // Hedif Kesim Derinlik Çizgisi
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

// STROK DIYAGRAMI CANVAS (Y Yüksekliği vs Açı Grafiği)
const StrokeDiagramCanvas: React.FC<{ params: KinematicParams, zeroPhase: number }> = ({ params, zeroPhase }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Strok grafiği koordinat noktalarını hesapla
    const points: { angle: number; cy: number; cutDepth: number }[] = [];
    let minCy = Infinity;
    let maxCy = -Infinity;

    const localPrev: Point = { x: 0, y: 0 };
    for (let a = 0; a <= 360; a += 1) {
      const res = solveKinematics(a, params, localPrev);
      if (!res.error) {
        localPrev.x = res.Bx;
        localPrev.y = res.By;
        const cutDepth = res.Cy + params.D/2 - params.tableY;
        points.push({ angle: a, cy: res.Cy, cutDepth });
        if (res.Cy < minCy) minCy = res.Cy;
        if (res.Cy > maxCy) maxCy = res.Cy;
      }
    }

    const height = 300;
    const ctx = setupSharpCanvas(canvas, canvasWidth, height);
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, height);

    // Padding değerleri
    const paddingLeft = 55;
    const paddingRight = 25;
    const paddingTop = 25;
    const paddingBottom = 35;

    const graphWidth = canvasWidth - paddingLeft - paddingRight;
    const graphHeight = height - paddingTop - paddingBottom;

    // Eksenleri Çiz
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, paddingTop);
    ctx.lineTo(paddingLeft, height - paddingBottom);
    ctx.lineTo(canvasWidth - paddingRight, height - paddingBottom);
    ctx.stroke();

    // Metin Stilleri
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px Inter, system-ui';
    ctx.textAlign = 'center';
    
    // X Ekseni (Açı 0° - 360°)
    for (let val = 0; val <= 360; val += 60) {
      const px = paddingLeft + (val / 360) * graphWidth;
      ctx.fillText(`${val}°`, px, height - paddingBottom + 14);
      ctx.beginPath();
      ctx.moveTo(px, height - paddingBottom);
      ctx.lineTo(px, height - paddingBottom + 4);
      ctx.stroke();
    }

    // Y Ekseni (Derinlik / Yükseklik)
    const sawRadius = params.D / 2;
    const minDepth = minCy + sawRadius - params.tableY;
    const maxDepth = maxCy + sawRadius - params.tableY;
    
    const rangeMin = Math.min(0, minDepth - 5);
    const rangeMax = Math.max(maxDepth + 5, params.woodThickness + 5);
    const depthSpan = rangeMax - rangeMin;

    ctx.textAlign = 'right';
    const numTicks = 6;
    for (let i = 0; i <= numTicks; i++) {
      const d = rangeMin + (depthSpan / numTicks) * i;
      const py = height - paddingBottom - (i / numTicks) * graphHeight;
      ctx.fillText(`${Math.round(d)} mm`, paddingLeft - 8, py + 3);
      ctx.beginPath();
      ctx.moveTo(paddingLeft - 4, py);
      ctx.lineTo(paddingLeft, py);
      ctx.stroke();
    }

    // Ahşap Kalınlığı Çizgisi (Turuncu)
    const woodTopY = height - paddingBottom - ((params.woodThickness - rangeMin) / depthSpan) * graphHeight;
    if (woodTopY >= paddingTop && woodTopY <= height - paddingBottom) {
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.4)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(paddingLeft, woodTopY);
      ctx.lineTo(canvasWidth - paddingRight, woodTopY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d97706';
      ctx.textAlign = 'right';
      ctx.fillText('Ahşap Üst Sınırı', canvasWidth - paddingRight, woodTopY - 5);
    }

    // Sıfır Referans Çizgisi (Tabla)
    const tableTopY = height - paddingBottom - ((0 - rangeMin) / depthSpan) * graphHeight;
    if (tableTopY >= paddingTop && tableTopY <= height - paddingBottom) {
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(paddingLeft, tableTopY);
      ctx.lineTo(canvasWidth - paddingRight, tableTopY);
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.textAlign = 'right';
      ctx.fillText('Tezgah Seviyesi (0mm)', canvasWidth - paddingRight, tableTopY - 5);
    }

    // Strok Eğrisini Çiz (Mavi)
    if (points.length > 0) {
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      
      points.forEach((p, idx) => {
        const px = paddingLeft + (p.angle / 360) * graphWidth;
        const py = height - paddingBottom - ((p.cutDepth - rangeMin) / depthSpan) * graphHeight;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Grafik Başlığı
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 12px Inter, system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('Testere Dalma Eğrisi / Açı Grafiği (Strok Diyagramı)', paddingLeft, paddingTop - 10);
  }, [params, canvasWidth]);

  return (
    <div ref={containerRef} className="w-full bg-slate-900/60 border border-slate-700/50 rounded-xl p-4 shadow-sm backdrop-blur-md">
      <canvas ref={canvasRef} className="w-full block" />
    </div>
  );
};

// ==========================================
// 5. ANA UYGULAMA BİLEŞENİ
// ==========================================
export default function App() {
  const [activeTab, setActiveTab] = useState<'simulation' | 'blueprint' | 'stroke'>('simulation');
  const [showParams, setShowParams] = useState(true); 

  // Hazır Presets Listesi
  const PRESETS = [
    {
      name: "Standart Kesim (Default)",
      description: "Genel amaçlı standart ahşap kesim parametreleri.",
      params: {
        r: 90.0,
        l: 320.0,
        dx: 610.0,
        dy: 210.0, 
        o2c: 460.0,
        cb: 90.0,
        alpha: 0.0,
        D: 400.0,
        tableY: 525.0,
        woodThickness: 40.0,
        woodWidth: 120.0,
        fenceX: 260.0
      }
    },
    {
      name: "Derin Dalma Kesimi",
      description: "Daha uzun krank yarıçapı ile maksimum kesme derinliği.",
      params: {
        r: 110.0,
        l: 350.0,
        dx: 650.0,
        dy: 230.0, 
        o2c: 490.0,
        cb: 100.0,
        alpha: 10.0,
        D: 450.0,
        tableY: 550.0,
        woodThickness: 70.0,
        woodWidth: 150.0,
        fenceX: 280.0
      }
    },
    {
      name: "Kompakt Tasarım",
      description: "Küçük tezgahlar için daraltılmış kollar ve kompakt bıçak.",
      params: {
        r: 70.0,
        l: 280.0,
        dx: 540.0,
        dy: 180.0, 
        o2c: 400.0,
        cb: 80.0,
        alpha: 0.0,
        D: 300.0,
        tableY: 460.0,
        woodThickness: 25.0,
        woodWidth: 90.0,
        fenceX: 220.0
      }
    }
  ];
  
  const [params, setParams] = useState<KinematicParams>(PRESETS[0].params);

  const zeroPhase = useMemo(() => findZeroPhase(params), [params]);

  const handleParamChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setParams(prev => ({ 
      ...prev, 
      [name]: value === '' ? '' : parseFloat(value) 
    }));
  };

  // Parametreleri JSON Olarak Dışa Aktarma
  const exportParams = () => {
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify({ ...params, zeroPhase }, null, 2)
    )}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', 'makine_kinematik_parametreleri.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-4 md:p-8 font-sans text-slate-100 antialiased">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Başlık / Header */}
        <div className="bg-slate-900/60 p-6 rounded-2xl shadow-xl border border-slate-800/80 backdrop-blur-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-3">
                <Settings className="text-indigo-500" />
                Testere Mekanizması Simülatörü
              </h1>
              <p className="text-slate-400 text-sm mt-1.5">
                Krank-Sarkaç Testere Mekanizması Kinematik Analiz ve Simülasyon Arayüzü
              </p>
            </div>
            
            <button 
              onClick={exportParams}
              className="flex justify-center items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg border border-slate-700 transition font-bold text-xs"
            >
              <Download size={14} /> Parametreleri İndir (JSON)
            </button>
          </div>
        </div>

        {/* Hazır Presets Şablonları */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PRESETS.map((p, idx) => (
            <button
              key={idx}
              onClick={() => setParams(p.params)}
              className="text-left bg-slate-900/40 hover:bg-slate-800/40 p-4 rounded-xl border border-slate-800 hover:border-indigo-500/50 transition-all duration-300 flex flex-col justify-between group"
            >
              <div>
                <h3 className="font-bold text-sm text-slate-200 group-hover:text-indigo-400 transition">{p.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{p.description}</p>
              </div>
              <span className="text-[10px] text-indigo-400 font-bold uppercase mt-3 tracking-wider group-hover:translate-x-1 transition-transform">Kullan &rarr;</span>
            </button>
          ))}
        </div>

        {/* Parametre Paneli */}
        <div className="bg-slate-900/60 rounded-xl shadow-xl border border-slate-800/80 overflow-hidden backdrop-blur-md">
          <div 
            className="bg-slate-900/40 p-3.5 px-5 flex justify-between items-center cursor-pointer border-b border-slate-800 hover:bg-slate-800/20 transition"
            onClick={() => setShowParams(!showParams)}
          >
            <div className="flex items-center gap-2 font-bold text-slate-300 text-sm uppercase tracking-wider">
              <Sliders size={16} className="text-indigo-400"/>
              Makine Mekanik Parametreleri
            </div>
            {showParams ? <ChevronUp size={18} className="text-slate-500"/> : <ChevronDown size={18} className="text-slate-500"/>}
          </div>
          
          {showParams && (
            <div className="p-5 space-y-6 animate-in slide-in-from-top-4 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                
                {/* 1. Grup: Krank & Biyel */}
                <div className="space-y-3 bg-slate-900/20 p-3.5 rounded-xl border border-slate-800/60">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-1.5">🔗 Krank & Biyel</h4>
                  <InputField label="Krank Yarıçapı (r)" name="r" value={params.r} onChange={handleParamChange} />
                  <InputField label="Biyel Uzunluğu (l)" name="l" value={params.l} onChange={handleParamChange} />
                </div>

                {/* 2. Grup: Pivot Konumu */}
                <div className="space-y-3 bg-slate-900/20 p-3.5 rounded-xl border border-slate-800/60">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-1.5">📍 Pivot Konumu (O2)</h4>
                  <InputField label="Yatay Konum (dx)" name="dx" value={params.dx} onChange={handleParamChange} />
                  <InputField label="Dikey Konum (dy)" name="dy" value={params.dy} onChange={handleParamChange} />
                </div>

                {/* 3. Grup: Kol Geometrisi */}
                <div className="space-y-3 bg-slate-900/20 p-3.5 rounded-xl border border-slate-800/60">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-1.5">📐 Kol Geometrisi</h4>
                  <InputField label="Kovan Kolu (O2C)" name="o2c" value={params.o2c} onChange={handleParamChange} />
                  <InputField label="Pim Ofseti (CB)" name="cb" value={params.cb} onChange={handleParamChange} />
                  <InputField label="Pim Açısı (Alfa)" name="alpha" value={params.alpha} onChange={handleParamChange} />
                </div>

                {/* 4. Grup: Testere & Tabla */}
                <div className="space-y-3 bg-slate-900/20 p-3.5 rounded-xl border border-slate-800/60">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-1.5">🪵 Kesim & Tabla Setup</h4>
                  <InputField label="Bıçak Çapı (D)" name="D" value={params.D} onChange={handleParamChange} />
                  <InputField label="Tabla Yüksekliği" name="tableY" value={params.tableY} onChange={handleParamChange} />
                  <InputField label="Ahşap Kalınlığı" name="woodThickness" value={params.woodThickness} onChange={handleParamChange} />
                  <InputField label="Ahşap Genişliği" name="woodWidth" value={params.woodWidth} onChange={handleParamChange} />
                </div>

              </div>

              {/* Dayama Konumu */}
              <div className="bg-amber-950/20 border border-amber-900/40 p-4 rounded-xl flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                  <h4 className="text-sm font-bold text-amber-400">🪵 Kılavuz Dayama Noktası (fenceX)</h4>
                  <p className="text-xs text-slate-400 mt-0.5">Ahşabın yaslandığı kılavuz bariyerinin yatay referans konumu.</p>
                </div>
                <div className="w-full sm:w-48">
                  <input 
                    type="number" 
                    name="fenceX" 
                    value={params.fenceX} 
                    onChange={handleParamChange}
                    className="w-full bg-slate-900 border border-amber-900/50 focus:border-amber-500 rounded-lg px-3 py-1.5 text-sm text-amber-300 font-semibold focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tab Butonları */}
        <div className="flex space-x-2 bg-slate-900/60 p-1.5 rounded-xl w-fit border border-slate-800/80 backdrop-blur-md">
          <button 
            onClick={() => setActiveTab('simulation')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider transition-all duration-300 ${activeTab === 'simulation' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Play size={14} />
            Simülasyon
          </button>
          <button 
            onClick={() => setActiveTab('blueprint')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider transition-all duration-300 ${activeTab === 'blueprint' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <PenTool size={14} />
            Teknik Şema
          </button>
          <button 
            onClick={() => setActiveTab('stroke')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider transition-all duration-300 ${activeTab === 'stroke' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Code size={14} />
            Strok Diyagramı
          </button>
        </div>

        {/* Görselleştirme Alanı */}
        <div className="animate-in fade-in zoom-in-95 duration-300">
          {activeTab === 'blueprint' && <BlueprintCanvas params={params} />}
          {activeTab === 'simulation' && <SimulationCanvas params={params} zeroPhase={zeroPhase} />}
          {activeTab === 'stroke' && <StrokeDiagramCanvas params={params} zeroPhase={zeroPhase} />}
        </div>

      </div>
    </div>
  );
}