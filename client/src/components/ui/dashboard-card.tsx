import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";

interface DashboardCardProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  iconClass?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  hoverEffect?: boolean;
  glowColor?: 'blue' | 'purple' | 'green' | 'cyan' | 'mixed';
  delay?: number;
  animate?: boolean;
}

export default function DashboardCard({
  title,
  description,
  icon,
  iconClass = "bg-blue-500/20",
  children,
  footer,
  className = "",
  hoverEffect = true,
  glowColor = 'blue',
  delay = 0,
  animate = true,
}: DashboardCardProps) {
  // Map glow color to appropriate shadow class
  const glowMap = {
    'blue': 'shadow-glow',
    'purple': 'shadow-purple-glow',
    'green': 'shadow-green-glow',
    'cyan': 'shadow-cyan-glow',
    'mixed': 'shadow-mixed-glow'
  };
  
  const shadowClass = glowMap[glowColor] || 'shadow-glow';
  
  // Base card component
  const cardContent = (
    <>
      {(title || description) && (
        <CardHeader className="pb-2 border-b border-gray-800/30">
          <div className="flex items-center justify-between">
            <div>
              {title && <CardTitle className="text-xl neon-text">{title}</CardTitle>}
              {description && <CardDescription className="text-gray-400">{description}</CardDescription>}
            </div>
            {icon && (
              <div className={`${iconClass} p-2 rounded-full ${shadowClass}`}>
                {icon}
              </div>
            )}
          </div>
        </CardHeader>
      )}
      
      <CardContent className={`${title || description ? 'pt-6' : 'pt-4'}`}>
        {children}
      </CardContent>
      
      {footer && (
        <CardFooter className="border-t border-gray-800/30 pt-4">
          {footer}
        </CardFooter>
      )}
    </>
  );
  
  // Return animated or static card based on animate prop
  if (animate) {
    return (
      <motion.div 
        className={`glassmorphism overflow-hidden border border-gray-800/40 rounded-2xl ${className}`}
        style={{ borderRadius: '16px' }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ 
          type: "spring", 
          stiffness: 300, 
          damping: 30, 
          delay 
        }}
        whileHover={hoverEffect ? { 
          y: -5, 
          boxShadow: "0 10px 30px -10px rgba(0, 208, 255, 0.3)",
          transition: { type: "spring", stiffness: 500, damping: 15 }
        } : undefined}
      >
        {cardContent}
      </motion.div>
    );
  }
  
  // Non-animated version
  return (
    <div className={`glassmorphism overflow-hidden border border-gray-800/40 rounded-2xl ${className} ${hoverEffect ? 'hover-lift' : ''}`}
         style={{ borderRadius: '16px' }}>
      {cardContent}
    </div>
  );
}

// Stat metric component for dashboard cards
interface MetricProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  iconBgClass?: string;
  glowColor?: 'blue' | 'purple' | 'green' | 'cyan';
  delay?: number;
  trend?: {
    value: number;
    isPositive: boolean;
  };
}

export function Metric({
  icon,
  label,
  value,
  iconBgClass = "bg-gradient-to-br from-blue-400/30 to-blue-500/10",
  glowColor = 'blue',
  delay = 0,
  trend
}: MetricProps) {
  const glowClass = 
    glowColor === 'blue' ? 'shadow-glow' : 
    glowColor === 'purple' ? 'shadow-purple-glow' : 
    glowColor === 'green' ? 'shadow-green-glow' : 
    'shadow-cyan-glow';

  return (
    <motion.div 
      className="flex flex-col items-center justify-center p-4 rounded-xl glass-panel border border-gray-800/40"
      whileHover={{ 
        scale: 1.02, 
        boxShadow: "0 8px 20px rgba(0, 0, 0, 0.2), 0 0 15px rgba(0, 208, 255, 0.15) inset",
        transition: { type: "spring", stiffness: 400, damping: 10 }
      }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ 
        type: "spring", 
        stiffness: 300, 
        damping: 30, 
        delay 
      }}
    >
      <motion.div 
        className={`p-3 ${iconBgClass} rounded-full mb-2 ${glowClass}`}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ 
          type: "spring", 
          stiffness: 500, 
          damping: 15, 
          delay: delay + 0.1 
        }}
      >
        {icon}
      </motion.div>
      
      <span className="text-sm text-gray-400">{label}</span>
      
      <motion.span 
        className="text-2xl font-bold neon-text mt-1"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: delay + 0.2 }}
      >
        {value}
      </motion.span>
      
      {trend && (
        <motion.div 
          className={`flex items-center mt-1 text-xs ${trend.isPositive ? 'text-green-400' : 'text-red-400'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: delay + 0.3 }}
        >
          <span className="mr-1">
            {trend.isPositive ? '↑' : '↓'}
          </span>
          <span>{trend.value}%</span>
        </motion.div>
      )}
    </motion.div>
  );
} 