import React from 'react';
import { ChevronDown } from 'lucide-react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
}

const normalize = (opt: string | SelectOption): SelectOption =>
  typeof opt === 'string' ? { value: opt, label: opt } : opt;

const Select: React.FC<SelectProps> = ({ value, onChange, options, placeholder }) => {
  return (
    <div style={{ position: 'relative' }}>
      <select
        className="input-field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          appearance: 'none',
          WebkitAppearance: 'none',
          MozAppearance: 'none',
          paddingRight: '2.75rem',
          cursor: 'pointer',
        }}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(normalize).map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <ChevronDown
        size={18}
        style={{
          position: 'absolute',
          right: '1rem',
          top: '50%',
          transform: 'translateY(-50%)',
          color: 'var(--text-color)',
          opacity: 0.5,
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};

export default Select;
