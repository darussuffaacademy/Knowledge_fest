import React, { useState, useEffect } from 'react';
import { useFirebase } from '../hooks/useFirebase';
import { Info, X } from 'lucide-react';

interface InstructionDisplayProps {
  pageTitle: string;
}

const InstructionDisplay: React.FC<InstructionDisplayProps> = ({ pageTitle }) => {
  const { state } = useFirebase();
  const [isVisible, setIsVisible] = useState(false);

  const instructionText = state?.instructions?.[pageTitle];

  useEffect(() => {
    if (instructionText && instructionText.trim() !== '') {
      setIsVisible(true);
    } else {
      setIsVisible(false);
    }
  }, [instructionText, pageTitle]);

  if (!isVisible) {
    return null;
  }

  return (
    <div className="mb-0 md:mb-6 p-4 border border-[#D4E2F7] dark:border-blue-900/50 bg-[#EEF4FF] dark:bg-blue-950/30 rounded-2xl shadow-xs flex items-start gap-3.5 transition-opacity duration-300 animate-fade-in">
      <div className="flex-shrink-0 mt-0.5">
        <Info className="h-5 w-5 text-[#385596] dark:text-blue-400" />
      </div>
      <div className="flex-grow">
        <h4 className="font-semibold text-sm text-[#1E3A6E] dark:text-blue-200">Instructions for this Page</h4>
        <p className="text-xs sm:text-sm text-[#334E80] dark:text-blue-300 whitespace-pre-wrap mt-0.5">{instructionText}</p>
      </div>
      <button
        onClick={() => setIsVisible(false)}
        className="p-1.5 rounded-full text-[#385596] dark:text-blue-400 hover:bg-blue-200/40 dark:hover:bg-blue-900/50 transition-colors"
        aria-label="Dismiss instruction"
      >
        <X className="h-4 w-4" />
      </button>
      <style>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default InstructionDisplay;
