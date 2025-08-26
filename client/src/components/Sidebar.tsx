import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LayoutDashboard,
  Upload, 
  TrendingUp, 
  Link as LinkIcon, 
  Settings, 
  ChevronLeft,
  User,
  Layers,
  Sparkles
} from 'lucide-react';
import BeanXLogo from './BeanXLogo';

// Sidebar context for persistent collapsed state
export const SidebarContext = React.createContext<{
  isCollapsed: boolean;
  toggleSidebar: () => void;
}>({
  isCollapsed: false,
  toggleSidebar: () => {},
});

interface SidebarLinkProps {
  icon: React.ReactNode;
  label: string;
  to: string;
  isActive: boolean;
  isCollapsed: boolean;
  onClick: () => void;
}

const SidebarLink: React.FC<SidebarLinkProps> = ({ 
  icon, 
  label, 
  to, 
  isActive, 
  isCollapsed, 
  onClick 
}) => {
  return (
    <motion.div
      className={`
        relative flex items-center px-3 py-3 mb-2 rounded-lg cursor-pointer group
        ${isActive 
          ? 'bg-black/50 shadow-lg' 
          : 'hover:bg-black/30'
        }
      `}
      onClick={onClick}
      whileHover={{ 
        scale: 1.03, 
        x: 4,
        transition: { type: "spring", stiffness: 400, damping: 10 }
      }}
      whileTap={{ scale: 0.97 }}
      aria-label={label}
      role="button"
    >
      {/* Active indicator */}
      {isActive && (
        <motion.div 
          className="absolute inset-0 rounded-lg opacity-40"
          style={{ 
            background: 'linear-gradient(90deg, #00D0FF 0%, #7B42FF 100%)',
            zIndex: 0 
          }}
          layoutId="activeBackground"
          transition={{ 
            type: "spring", 
            stiffness: 500, 
            damping: 30 
          }}
        />
      )}

      {/* Icon with glow effect */}
      <div className={`
        relative z-10 flex items-center justify-center 
        ${isActive ? 'text-white' : 'text-gray-400 group-hover:text-white'}
        transition-all duration-200
      `}>
        <motion.div 
          className={`
            ${isActive ? 'shadow-glow' : 'group-hover:shadow-glow-hover'} 
            rounded-full p-1.5
          `}
          initial={false}
          animate={isActive ? { 
            scale: 1.1,
            transition: { type: "spring", stiffness: 400, damping: 10 }
          } : { scale: 1 }}
        >
          {icon}
        </motion.div>
      </div>
      
      {/* Label with animation */}
      <AnimatePresence>
        {!isCollapsed && (
          <motion.span
            initial={{ opacity: 0, x: -10, width: 0 }}
            animate={{ opacity: 1, x: 0, width: 'auto' }}
            exit={{ opacity: 0, x: -10, width: 0 }}
            transition={{ 
              type: "spring", 
              stiffness: 500, 
              damping: 30,
              opacity: { duration: 0.2 } 
            }}
            className={`
              ml-3 text-sm font-medium relative z-10 whitespace-nowrap
              ${isActive ? 'text-white' : 'text-gray-400 group-hover:text-white'}
              transition-colors duration-200
            `}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Get sidebar state from localStorage or default to false
const getSavedSidebarState = (): boolean => {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('sidebarCollapsed');
    return saved ? JSON.parse(saved) : false;
  }
  return false;
};

const Sidebar: React.FC = () => {
  const [location, navigate] = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(getSavedSidebarState);
  
  // Set CSS variable for sidebar width to be used by other components
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--sidebar-width', 
      isCollapsed ? '80px' : '240px'
    );
    
    return () => {
      document.documentElement.style.removeProperty('--sidebar-width');
    };
  }, [isCollapsed]);
  
  // Save sidebar state to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('sidebarCollapsed', JSON.stringify(isCollapsed));
  }, [isCollapsed]);
  
  // Reordered navigation items according to requirements
  const navItems = [
    { icon: <LayoutDashboard size={20} />, label: 'Dashboard', to: '/' },
    { icon: <Upload size={20} />, label: 'Upload', to: '/upload' },
    { icon: <TrendingUp size={20} />, label: 'Earnings', to: '/earnings' },
    { icon: <LinkIcon size={20} />, label: 'Connect', to: '/connect-accounts' },
    { icon: <Settings size={20} />, label: 'Settings', to: '/settings' },
  ];

  const toggleSidebar = () => {
    setIsCollapsed(!isCollapsed);
  };

  const handleNavigate = (to: string) => {
    navigate(to);
  };

  return (
    <SidebarContext.Provider value={{ isCollapsed, toggleSidebar }}>
      <motion.div
        className="fixed top-0 left-0 h-full bg-gray-900/95 border-r border-gray-800/40 shadow-xl z-50"
        initial={{ width: isCollapsed ? 80 : 240 }}
        animate={{ 
          width: isCollapsed ? 80 : 240,
          transition: { type: "spring", stiffness: 500, damping: 30 }
        }}
        style={{
          backgroundImage: 'linear-gradient(180deg, rgba(13,13,15,0.97) 0%, rgba(16,16,22,0.97) 100%)',
          boxShadow: '0 4px 30px rgba(0, 0, 0, 0.3), 0 0 15px rgba(0, 208, 255, 0.1) inset'
        }}
      >
        {/* Logo Area */}
        <motion.div 
          className={`
            flex items-center justify-center h-[64px] border-b border-gray-800/40
            ${isCollapsed ? 'px-2' : 'px-4'}
          `}
          animate={{ 
            justifyContent: isCollapsed ? 'center' : 'flex-start',
          }}
        >
          <motion.div 
            className="flex-shrink-0 flex items-center cursor-pointer"
            onClick={() => handleNavigate("/")}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <BeanXLogo 
              height={50}
              className="hover:opacity-90 transition-opacity" 
              style={{ filter: "drop-shadow(0 0 8px rgba(0, 208, 255, 0.6))" }} 
            />
          </motion.div>
        </motion.div>
        
        <motion.div 
          className="p-4 flex flex-col h-[calc(100%-64px)]"
        >
          {/* Navigation links */}
          <div className="flex-grow space-y-1">
            {navItems.map((item) => (
              <SidebarLink
                key={item.to}
                icon={item.icon}
                label={item.label}
                to={item.to}
                isActive={location === item.to}
                isCollapsed={isCollapsed}
                onClick={() => handleNavigate(item.to)}
              />
            ))}
          </div>
          
          {/* Collapse button */}
          <motion.button
            onClick={toggleSidebar}
            className="mt-6 flex items-center justify-center w-full p-2 rounded-md bg-black/50 text-gray-400 hover:text-white transition-colors duration-200"
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.95 }}
            animate={{
              backgroundColor: isCollapsed ? 'rgba(0, 0, 0, 0.5)' : 'rgba(0, 0, 0, 0.5)'
            }}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <motion.div
              animate={{ rotate: isCollapsed ? 180 : 0 }}
              transition={{ duration: 0.3 }}
            >
              <ChevronLeft size={18} />
            </motion.div>
            <AnimatePresence>
              {!isCollapsed && (
                <motion.span 
                  className="ml-2 text-sm"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  Collapse
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </motion.div>
      </motion.div>
    </SidebarContext.Provider>
  );
};

export default Sidebar; 