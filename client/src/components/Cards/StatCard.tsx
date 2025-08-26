import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface StatCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  iconBackgroundClass?: string;
  children?: ReactNode;
  className?: string;
  delay?: number;
  glowColor?: 'blue' | 'purple' | 'green' | 'mixed';
}

export default function StatCard({
  title,
  description,
  icon,
  iconBackgroundClass = "bg-blue-500/20",
  children,
  className = "",
  delay = 0,
  glowColor = 'blue',
}: StatCardProps) {
  // Map glow color to appropriate shadow
  const glowMap = {
    'blue': 'shadow-glow',
    'purple': 'shadow-purple-glow',
    'green': 'shadow-green-glow',
    'mixed': ''
  };
  
  const shadowClass = glowMap[glowColor];
  const gradientBorderClass = glowColor === 'mixed' 
    ? 'border-[rgba(125,99,210,0.3)]' 
    : 'border-cyan-500/20';

  return (
    <motion.div 
      variants={{
        hidden: { opacity: 0, scale: 0.95, y: 20 },
        show: { 
          opacity: 1,
          scale: 1,
          y: 0,
          transition: {
            type: "spring",
            stiffness: 300,
            damping: 15,
            delay: delay
          } 
        }
      }}
      whileHover={{ y: -5, boxShadow: "0 10px 30px -10px rgba(0, 208, 255, 0.3)" }}
      className={`glassmorphism overflow-hidden border ${gradientBorderClass} rounded-2xl ${className}`}
      style={{ borderRadius: '16px' }}
    >
      <CardHeader className="pb-2 border-b border-cyan-500/10">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl neon-text">{title}</CardTitle>
            {description && (
              <CardDescription className="text-gray-400">{description}</CardDescription>
            )}
          </div>
          {icon && (
            <div className={`${iconBackgroundClass} p-2 rounded-full ${shadowClass}`}>
              {icon}
            </div>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="pt-6">
        {children}
      </CardContent>
    </motion.div>
  );
}

// Metric component for displaying stats with icons
interface MetricProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  iconBackgroundClass?: string;
  glowColor?: 'blue' | 'purple' | 'green';
  delay?: number;
}

export function Metric({ 
  icon, 
  label, 
  value, 
  iconBackgroundClass = "bg-gradient-to-br from-blue-400/30 to-blue-500/10",
  glowColor = 'blue',
  delay = 0
}: MetricProps) {
  const glowClass = glowColor === 'blue' ? 'shadow-glow' : 
    glowColor === 'purple' ? 'shadow-purple-glow' : 'shadow-green-glow';

  return (
    <motion.div 
      className="flex flex-col items-center justify-center p-4 rounded-xl glass-panel border border-cyan-500/10"
      whileHover={{ scale: 1.02, transition: { duration: 0.2 } }}
    >
      <motion.div 
        className={`p-3 ${iconBackgroundClass} rounded-full mb-2 ${glowClass}`}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay, type: "spring", stiffness: 500 }}
      >
        {icon}
      </motion.div>
      <span className="text-sm text-gray-400">{label}</span>
      <motion.span 
        className="text-2xl font-bold neon-text"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: delay + 0.1 }}
      >
        {value}
      </motion.span>
    </motion.div>
  );
} 