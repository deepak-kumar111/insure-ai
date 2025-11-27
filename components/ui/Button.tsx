import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  isLoading, 
  className = '', 
  disabled,
  ...props 
}) => {
  const baseStyles = "px-5 py-2.5 rounded-lg font-medium transition-all duration-300 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variants = {
    // Primary: Deep Charcoal/Black for high contrast luxury feel
    primary: "bg-stone-900 text-[#FDFBF7] hover:bg-stone-800 hover:shadow-lg hover:shadow-stone-900/10 active:translate-y-0.5 focus:ring-stone-500",
    // Secondary: Warm white with stone border
    secondary: "bg-[#FDFBF7] text-stone-700 border border-stone-200 hover:bg-white hover:border-stone-300 hover:shadow-sm focus:ring-stone-200",
    // Danger: Muted red
    danger: "bg-red-700 text-white hover:bg-red-800 shadow-sm focus:ring-red-500/30",
    // Ghost: Subtle hover
    ghost: "text-stone-500 hover:bg-stone-100/50 hover:text-stone-900",
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${className}`}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading ? (
        <>
          <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="opacity-90">Processing...</span>
        </>
      ) : children}
    </button>
  );
};