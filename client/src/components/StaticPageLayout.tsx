import React from 'react';
import { motion } from 'framer-motion';
import Header from './Header';
import Footer from './Footer';
import { useScrollToTop } from '@/hooks/use-scroll-to-top';

interface StaticPageLayoutProps {
  children: React.ReactNode;
  title: string;
  description?: string;
}

export function StaticPageLayout({ children, title, description }: StaticPageLayoutProps) {
  useScrollToTop();
  
  return (
    <div className="min-h-screen bg-[#0a0f1c] text-gray-200 flex flex-col">
      <Header />
      <main className="flex-grow">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
            className="space-y-12"
          >
            <div className="text-center space-y-6">
              <motion.h1 
                className="text-4xl md:text-6xl font-bold tracking-tight"
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.2 }}
                style={{
                  background: 'linear-gradient(90deg, #00e5ff, #0091ea)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  textShadow: '0 0 15px rgba(0, 229, 255, 0.4)'
                }}
              >
                {title}
              </motion.h1>
              {description && (
                <motion.p 
                  className="text-xl text-gray-300 max-w-3xl mx-auto font-light leading-relaxed"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.7, delay: 0.4 }}
                >
                  {description}
                </motion.p>
              )}
            </div>

            <motion.div 
              className="prose prose-invert prose-lg max-w-none"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              style={{
                '--tw-prose-headings': '#00e5ff',
                '--tw-prose-links': '#0091ea',
              } as React.CSSProperties}
            >
              <div className="backdrop-blur-md bg-gray-900/40 rounded-2xl p-8 shadow-2xl border border-gray-800/50">
                {children}
              </div>
            </motion.div>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}