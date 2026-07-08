import { useState, useMemo } from 'react';
import { Settings, Play, PenTool, Code, Sliders, ChevronUp, ChevronDown, Download } from 'lucide-react';
import { KinematicParams } from './types';
import { findZeroPhase } from './kinematics';
import { InputField } from './components/InputField';
import { BlueprintCanvas } from './components/BlueprintCanvas';
import { SimulationCanvas } from './components/SimulationCanvas';
import { StrokeDiagramCanvas } from './components/StrokeDiagramCanvas';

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
          {activeTab === 'stroke' && <StrokeDiagramCanvas params={params} />}
        </div>

      </div>
    </div>
  );
}
