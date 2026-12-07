import React from 'react';

interface CardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}

const Card: React.FC<CardProps> = ({ title, children, className = '', action }) => {
  return (
    <div className={`relative bg-white dark:bg-zinc-900 rounded-2xl shadow-soft-card border border-[#EAE4DD] dark:border-zinc-800 overflow-hidden transition-colors duration-200 ${className}`}>
      <div className="px-6 py-5 sm:px-8 sm:py-5 flex justify-between items-center border-b border-[#F2EDE7] dark:border-zinc-800/80">
        <div className="flex items-center gap-3 min-w-0">
          <h3 className="text-lg font-bold font-serif text-amazio-primary dark:text-rose-500 tracking-tight truncate">
            {title}
          </h3>
        </div>
        {action && <div className="ml-4 shrink-0">{action}</div>}
      </div>

      <div className="p-6 sm:p-8">
        {children}
      </div>
    </div>
  );
};

export default Card;
