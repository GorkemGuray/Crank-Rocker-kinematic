import React from 'react';
import { KinematicParams } from '../types';

interface InputFieldProps {
  label: string;
  name: keyof KinematicParams;
  value: number | '';
  step?: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const InputField: React.FC<InputFieldProps> = ({ label, name, value, step = 1, onChange }) => (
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
