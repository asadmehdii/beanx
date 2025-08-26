import React from 'react';

type CampaignType = 'branded' | 'without-branded';

interface CampaignTabsProps {
  activeTab: CampaignType;
  onTabChange: (tab: CampaignType) => void;
}

export default function CampaignTabs({ activeTab, onTabChange }: CampaignTabsProps) {
  return (
    <div className="flex w-full mb-6 gap-2">
      <button
        className={`px-4 py-2 rounded-full transition-colors duration-150 ease-out border ${
          activeTab === 'branded'
            ? 'bg-cyan-500 text-white border-cyan-500'
            : 'bg-transparent text-white/80 border-white/10 hover:border-cyan-400'
        }`}
        onClick={() => onTabChange('branded')}
      >
        Branded Overlay
      </button>
      <button
        className={`px-4 py-2 rounded-full transition-colors duration-150 ease-out border ${
          activeTab === 'without-branded'
            ? 'bg-cyan-500 text-white border-cyan-500'
            : 'bg-transparent text-white/80 border-white/10 hover:border-cyan-400'
        }`}
        onClick={() => onTabChange('without-branded')}
      >
        Without Branded Overlay
      </button>
    </div>
  );
} 