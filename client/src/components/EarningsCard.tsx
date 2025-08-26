import { ReactNode } from "react";
import { Button } from "./ui/button";
import { FaWallet } from "react-icons/fa";

interface EarningsCardProps {
  title: string;
  value: string;
  icon: ReactNode;
  trend?: number;
  trendText?: string;
  trendIsCount?: boolean;
  actionButton?: ReactNode;
  onCashout?: () => void;
}

export default function EarningsCard({ 
  title, 
  value, 
  icon, 
  trend, 
  trendText,
  trendIsCount = false,
  actionButton,
  onCashout
}: EarningsCardProps) {
  const cashoutButton = onCashout && !actionButton ? (
    <Button 
      onClick={onCashout}
      className="mt-2 w-full py-1.5 bg-brand-blue text-white rounded-lg hover:bg-brand-dark-blue transition text-sm font-medium"
    >
      <FaWallet className="h-3 w-3 mr-1" /> Cash Out
    </Button>
  ) : actionButton;

  return (
    <div className="modern-tile">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm text-gray-300">{title}</p>
          <h3 className="text-2xl font-bold mt-1 text-white">{value}</h3>
        </div>
        <div className="flex items-center justify-center p-3 rounded-full bg-gray-800 border border-gray-700 shadow-lg">
          {icon}
        </div>
      </div>
      
      {trend !== undefined && !actionButton && !onCashout && (
        <div className={`mt-2 text-xs flex items-center ${trend > 0 ? 'text-green-400' : trend < 0 ? 'text-red-400' : 'text-gray-400'}`}>
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            className="h-4 w-4 mr-1" 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d={trend > 0 ? "M5 10l7-7m0 0l7 7m-7-7v18" : trend < 0 ? "M19 14l-7 7m0 0l-7-7m7 7V3" : "M5 12h14"} 
            />
          </svg>
          <span>
            {trendIsCount 
              ? `${trend} ${trendText}` 
              : `${trend > 0 ? 'Up' : trend < 0 ? 'Down' : 'No change'} ${Math.abs(trend)}% ${trendText}`
            }
          </span>
        </div>
      )}
      
      {(cashoutButton) && (
        <div className="mt-2">
          {cashoutButton}
        </div>
      )}
    </div>
  );
}
