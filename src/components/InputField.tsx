import { KinematicParams } from '../types';

interface InputFieldProps {
  label: string;
  name: keyof KinematicParams;
  value: number | '';
  step?: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const InputField: React.FC<InputFieldProps> = ({ label, name, value, step = 1, onChange }) => (
  <label className="flex items-center justify-between gap-2 text-xs">
    <span className="text-gray-500 shrink-0">{label}</span>
    <input
      type="number"
      name={name}
      value={value}
      step={step}
      onChange={onChange}
      className="w-20 bg-white border border-gray-300 rounded px-2 py-1 text-right text-gray-800 focus:outline-none focus:border-indigo-500 transition text-xs"
    />
  </label>
);
