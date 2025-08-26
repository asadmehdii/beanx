import React, { useEffect } from 'react';
import Header from './Header';
import NewFooter from './NewFooter';
import { useScrollToTop } from '@/hooks/use-scroll-to-top';

interface FooterPageLayoutProps {
  title: string;
  children: React.ReactNode;
}

export default function FooterPageLayout({ title, children }: FooterPageLayoutProps) {
  // Utiliser le hook pour réinitialiser la position de défilement
  useScrollToTop();

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Fixed position background with gradient */}
      <div className="fixed inset-0 bg-gray-900" aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 opacity-80" />
        <div className="absolute inset-0" 
          style={{
            backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(30, 150, 252, 0.07) 0%, transparent 25%), radial-gradient(circle at 80% 80%, rgba(74, 224, 255, 0.05) 0%, transparent 25%)'
          }}
        />
      </div>

      {/* Content wrapper with proper z-index */}
      <div className="relative z-10 flex flex-col min-h-screen">
        <Header />
        <main className="flex-grow py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-3xl font-bold text-blue-400 mb-6">{title}</h1>
            <div className="footer-page-content p-6 rounded-lg bg-gray-800/40 backdrop-blur-sm border border-gray-700 shadow-xl">
              <div className="prose prose-invert max-w-none">
                {children}
              </div>
            </div>
          </div>
        </main>
        <NewFooter />
      </div>
    </div>
  );
}