import React from 'react';
import { COUNTRIES } from '../constants';
import { VideoFormat, CountryOption } from '../types';

interface ControlsProps {
  selectedCountry: CountryOption | null;
  onSelectCountry: (c: CountryOption) => void;
  format: VideoFormat;
  onSelectFormat: (f: VideoFormat) => void;
  onGenerate: () => void;
  isProcessing: boolean;
}

export const Controls: React.FC<ControlsProps> = ({
  selectedCountry,
  onSelectCountry,
  format,
  onSelectFormat,
  onGenerate,
  isProcessing
}) => {
  return (
    <div className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700 w-full max-w-md mx-auto mb-8">
      <h2 className="text-xl font-bold mb-4 text-white flex items-center gap-2">
        <span>🎬</span> Setup Project
      </h2>
      
      <div className="space-y-4">
        {/* Country Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1">Select Country Flag</label>
          <select
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            value={selectedCountry?.code || ""}
            onChange={(e) => {
              const country = COUNTRIES.find(c => c.code === e.target.value);
              if (country) onSelectCountry(country);
            }}
            disabled={isProcessing}
          >
            <option value="" disabled>Choose a country...</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Format Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-400 mb-1">Video Format</label>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onSelectFormat(VideoFormat.Short)}
              disabled={isProcessing}
              className={`p-3 rounded-lg border flex flex-col items-center justify-center transition-all ${
                format === VideoFormat.Short
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-slate-600 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <div className="w-4 h-7 border-2 border-current rounded-sm mb-1 opacity-70"></div>
              <span className="text-xs font-semibold">Short (9:16)</span>
              <span className="text-[10px] opacity-75">~60s</span>
            </button>
            
            <button
              onClick={() => onSelectFormat(VideoFormat.Long)}
              disabled={isProcessing}
              className={`p-3 rounded-lg border flex flex-col items-center justify-center transition-all ${
                format === VideoFormat.Long
                  ? 'bg-purple-600 border-purple-500 text-white'
                  : 'bg-slate-900 border-slate-600 text-slate-400 hover:bg-slate-800'
              }`}
            >
              <div className="w-7 h-4 border-2 border-current rounded-sm mb-1 opacity-70"></div>
              <span className="text-xs font-semibold">Long (16:9)</span>
              <span className="text-[10px] opacity-75">2-5 min</span>
            </button>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={onGenerate}
          disabled={!selectedCountry || isProcessing}
          className={`w-full py-4 rounded-lg font-bold text-lg shadow-lg transition-all transform active:scale-95 ${
            !selectedCountry || isProcessing
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
              : 'bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-400 hover:to-purple-500 text-white'
          }`}
        >
          {isProcessing ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Creating Magic...
            </span>
          ) : (
            "Generate Video"
          )}
        </button>
      </div>
    </div>
  );
};