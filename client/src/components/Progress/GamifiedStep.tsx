import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';

interface Step {
  id: number | string;
  label: string;
  completed: boolean;
  icon?: ReactNode;
  subtitle?: string;
}

interface GamifiedStepProps {
  steps: Step[];
  progressPercentage: number;
  title?: string;
  completionMessage?: string;
  onStepClick?: (step: Step) => void;
  className?: string;
  barColor?: string;
}

export default function GamifiedStep({
  steps,
  progressPercentage,
  title = "Progress",
  completionMessage = "Congratulations! You've completed all steps.",
  onStepClick,
  className = "",
  barColor = "bg-gradient-to-r from-cyan-400 to-blue-500"
}: GamifiedStepProps) {
  const completedSteps = steps.filter(step => step.completed).length;
  const nextStep = steps.find(step => !step.completed);
  const allCompleted = completedSteps === steps.length;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Progress Header and Bar */}
      <div>
        <div className="flex justify-between mb-2 items-center">
          <h4 className="text-sm font-medium text-gray-300">
            {title}
          </h4>
          <span className="text-xs font-medium text-cyan-300">
            {progressPercentage.toFixed(0)}%
          </span>
        </div>
        
        <div className="relative h-2 w-full bg-gray-800 rounded-full overflow-hidden">
          <motion.div 
            className={`absolute top-0 left-0 h-full ${barColor}`}
            style={{ 
              boxShadow: "0 0 10px rgba(0, 208, 255, 0.4)" 
            }}
            initial={{ width: 0 }}
            animate={{ width: `${progressPercentage}%` }}
            transition={{ duration: 1, delay: 0.2 }}
          />
        </div>
        
        {allCompleted ? (
          <motion.p 
            className="text-sm text-cyan-300 mt-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {completionMessage}
          </motion.p>
        ) : nextStep && (
          <motion.p 
            className="text-sm text-gray-400 mt-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Next: {nextStep.label}
          </motion.p>
        )}
      </div>
      
      {/* Steps List */}
      <div className="space-y-3">
        {steps.map((step, index) => (
          <StepItem
            key={step.id}
            step={step}
            index={index}
            onClick={onStepClick ? () => onStepClick(step) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

// Individual step item
interface StepItemProps {
  step: Step;
  index: number;
  onClick?: () => void;
}

function StepItem({ step, index, onClick }: StepItemProps) {
  return (
    <motion.div 
      className={`
        flex items-center p-3 rounded-lg cursor-pointer
        ${step.completed 
          ? "bg-gradient-to-r from-blue-900/30 to-indigo-900/30 border border-blue-500/20" 
          : "glass-panel border border-gray-700/30"}
      `}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 + index * 0.1 }}
      whileHover={{ scale: 1.02, x: 5 }}
      onClick={onClick}
    >
      <div className={`
        mr-4 p-2 rounded-full flex items-center justify-center 
        ${step.completed 
          ? "bg-blue-500/20 shadow-glow" 
          : "bg-gray-800/50"}
      `}>
        {step.completed ? (
          <CheckCircle2 className="h-4 w-4 text-cyan-300" />
        ) : (
          <div className="h-4 w-4 flex items-center justify-center">
            {step.icon || step.id}
          </div>
        )}
      </div>
      <div>
        <h4 className={`font-medium ${step.completed ? "text-cyan-300" : "text-gray-300"}`}>
          {step.label}
        </h4>
        {step.completed ? (
          <motion.p 
            className="text-xs text-gray-400 mt-0.5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            Completed
          </motion.p>
        ) : step.subtitle && (
          <p className="text-xs text-gray-500 mt-0.5">{step.subtitle}</p>
        )}
      </div>
    </motion.div>
  );
} 