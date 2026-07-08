import { useState, useMemo } from 'react';
import { Play, PenTool, Code, Terminal, Download, ChevronDown, ChevronUp } from 'lucide-react';
import { KinematicParams } from './types';
import { findZeroPhase } from './kinematics';
import { InputField } from './components/InputField';
import { BlueprintCanvas } from './components/BlueprintCanvas';
import { SimulationCanvas } from './components/SimulationCanvas';
import { StrokeDiagramCanvas } from './components/StrokeDiagramCanvas';
import { PLCCodeViewer } from './components/PLCCodeViewer';

const PRESETS = [
  {
    name: "Standart Kesim",
    params: {
      r: 90, l: 320, dy: 610, dz: 210,
      o2c: 460, cb: 90, alpha: 0,
      D: 400, tableZ: 525,
      woodThickness: 40, woodWidth: 120, fenceY: 260
    }
  },
  {
    name: "Derin Dalma",
    params: {
      r: 110, l: 350, dy: 650, dz: 230,
      o2c: 490, cb: 100, alpha: 10,
      D: 450, tableZ: 550,
      woodThickness: 70, woodWidth: 150, fenceY: 280
    }
  },
  {
    name: "Kompakt",
    params: {
      r: 70, l: 280, dy: 540, dz: 180,
      o2c: 400, cb: 80, alpha: 0,
      D: 300, tableZ: 460,
      woodThickness: 25, woodWidth: 90, fenceY: 220
    }
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'simulation' | 'blueprint' | 'stroke' | 'plc'>('simulation');
  const [showParams, setShowParams] = useState(true);
  const [params, setParams] = useState<KinematicParams>(PRESETS[0].params);
  const zeroPhase = useMemo(() => findZeroPhase(params), [params]);

  const handleParamChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setParams(prev => ({ ...prev, [name]: value === '' ? '' : parseFloat(value) }));
  };

  const exportParams = () => {
    const href = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify({ ...params, zeroPhase }, null, 2))}`;
    const a = document.createElement('a');
    a.href = href;
    a.download = 'kinematic_params.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const tabs = [
    { id: 'simulation' as const, label: 'Simulasyon', icon: Play },
    { id: 'blueprint' as const, label: 'Semalar', icon: PenTool },
    { id: 'stroke' as const, label: 'Strok', icon: Code },
    { id: 'plc' as const, label: 'PLC ST', icon: Terminal },
  ];

  return (
    <div className="min-h-screen bg-white text-gray-800 font-sans antialiased">
      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 pb-3">
          <h1 className="text-lg font-semibold text-gray-900">Kinematik Simulator</h1>
          <button onClick={exportParams} className="text-xs text-gray-400 hover:text-gray-700 transition flex items-center gap-1">
            <Download size={12} /> Disa Aktar
          </button>
        </div>

        {/* Presets */}
        <div className="flex gap-2">
          {PRESETS.map((p, i) => (
            <button
              key={i}
              onClick={() => setParams(p.params)}
              className="px-3 py-1.5 text-xs rounded border border-gray-300 bg-gray-50 hover:bg-gray-100 transition"
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Parameters toggle */}
        <button
          onClick={() => setShowParams(!showParams)}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 transition"
        >
          {showParams ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          Parametreler
        </button>

        {showParams && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3">

            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-400 uppercase tracking-wide">Krank &amp; Biyel</div>
              <InputField label="Krank (r)" name="r" value={params.r} onChange={handleParamChange} />
              <InputField label="Biyel (l)" name="l" value={params.l} onChange={handleParamChange} />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-400 uppercase tracking-wide">Pivot O2</div>
              <InputField label="Yanal (dy)" name="dy" value={params.dy} onChange={handleParamChange} />
              <InputField label="Dusey (dz)" name="dz" value={params.dz} onChange={handleParamChange} />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-400 uppercase tracking-wide">Kol Geometrisi</div>
              <InputField label="Kovan (O2C)" name="o2c" value={params.o2c} onChange={handleParamChange} />
              <InputField label="Pim (CB)" name="cb" value={params.cb} onChange={handleParamChange} />
              <InputField label="Aci (alpha)" name="alpha" value={params.alpha} onChange={handleParamChange} />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-gray-400 uppercase tracking-wide">Kesim</div>
              <InputField label="Bicak (D)" name="D" value={params.D} onChange={handleParamChange} />
              <InputField label="Tabla Z" name="tableZ" value={params.tableZ} onChange={handleParamChange} />
              <InputField label="Agac Kalinlik" name="woodThickness" value={params.woodThickness} onChange={handleParamChange} />
              <InputField label="Agac Genislik" name="woodWidth" value={params.woodWidth} onChange={handleParamChange} />
              <InputField label="Dayama (fenceY)" name="fenceY" value={params.fenceY} onChange={handleParamChange} />
            </div>

          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          {tabs.map(t => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium border-b-2 transition ${
                  active ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}
              >
                <t.icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Canvas */}
        {activeTab === 'blueprint' && <BlueprintCanvas params={params} />}
        {activeTab === 'simulation' && <SimulationCanvas params={params} zeroPhase={zeroPhase} />}
        {activeTab === 'stroke' && <StrokeDiagramCanvas params={params} />}
        {activeTab === 'plc' && <PLCCodeViewer params={params} zeroPhase={zeroPhase} />}

      </div>
    </div>
  );
}
