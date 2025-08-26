import React, { ButtonHTMLAttributes, ReactNode } from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { cn } from '@/lib/utils';

interface AnimatedButtonProps {
  children: ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'link' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  glowColor?: 'blue' | 'purple' | 'green' | 'cyan' | 'red';
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  isLoading?: boolean;
  ripple?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
}

const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  glowColor = 'blue',
  leftIcon,
  rightIcon,
  isLoading = false,
  ripple = true,
  disabled,
  onClick,
  type = 'button',
  ...props
}) => {
  // Map variants to classes
  const variantClasses = {
    primary: 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500',
    secondary: 'bg-gray-800/70 text-gray-100 hover:bg-gray-700/70',
    outline: 'bg-transparent border border-gray-700 text-gray-300 hover:bg-gray-800/50 hover:text-white',
    ghost: 'bg-transparent text-gray-300 hover:bg-gray-800/50 hover:text-white',
    link: 'bg-transparent text-cyan-400 hover:text-cyan-300 p-0 h-auto',
    danger: 'bg-gradient-to-r from-red-600 to-red-700 text-white hover:from-red-500 hover:to-red-600',
  };

  // Map sizes to classes
  const sizeClasses = {
    sm: 'text-xs px-3 py-1.5 rounded-lg',
    md: 'text-sm px-4 py-2 rounded-lg',
    lg: 'text-base px-6 py-3 rounded-xl',
    icon: 'p-2 rounded-full',
  };

  // Map glow colors to shadow classes
  const glowClasses = {
    blue: 'shadow-glow',
    purple: 'shadow-purple-glow',
    green: 'shadow-green-glow',
    cyan: 'shadow-cyan-glow',
    red: 'shadow-red-glow',
  };

  // Only apply glow to primary and danger variants
  const shouldGlow = ['primary', 'danger'].includes(variant);
  const glowClass = shouldGlow ? glowClasses[glowColor] : '';
  
  // Combine all classes
  const buttonClasses = cn(
    'relative font-medium transition-all flex items-center justify-center',
    variantClasses[variant],
    sizeClasses[size],
    ripple && 'btn-ripple',
    disabled && 'opacity-50 cursor-not-allowed',
    glowClass,
    className
  );

  return (
    <motion.button
      className={buttonClasses}
      disabled={disabled || isLoading}
      onClick={onClick}
      type={type}
      whileHover={!disabled && !isLoading ? { scale: 1.03 } : undefined}
      whileTap={!disabled && !isLoading ? { scale: 0.97 } : undefined}
      transition={{ type: "spring", stiffness: 500, damping: 15 }}
    >
      {isLoading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </span>
      )}
      
      <span className={cn('flex items-center', isLoading && 'invisible')}>
        {leftIcon && <span className="mr-2">{leftIcon}</span>}
        {children}
        {rightIcon && <span className="ml-2">{rightIcon}</span>}
      </span>
    </motion.button>
  );
};

export default AnimatedButton; 