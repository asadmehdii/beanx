import React from 'react';
import Header from './Header';
import NewFooter from './NewFooter';

interface FooterPageProps {
  title: string;
  children: React.ReactNode;
}

export default function FooterPage({ title, children }: FooterPageProps) {
  return (
    <div className="flex flex-col min-h-screen bg-gray-950">
      <Header />
      <main className="flex-grow">
        <div className="container mx-auto px-4 py-12">
          <h1 className="text-3xl font-bold text-blue-400 mb-6">{title}</h1>
          <div className="bg-gray-900/50 p-6 rounded-lg border border-gray-800 text-gray-100">
            {children}
          </div>
        </div>
      </main>
      <NewFooter />
    </div>
  );
}