import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "./ui/button";
import NewFooter from "./NewFooter";

interface PublicLayoutProps {
  children: ReactNode;
}

export default function PublicLayout({ children }: PublicLayoutProps) {
  const [, navigate] = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-black">
      {/* Simple header for public pages */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-black/80 backdrop-blur-md border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex-shrink-0">
              <Link href="/">
                <img 
                  src="/beanxlogo.png" 
                  alt="BeanX" 
                  className="h-10 w-auto cursor-pointer" 
                  style={{ filter: "drop-shadow(0 0 8px rgba(0, 208, 255, 0.5))" }}
                />
              </Link>
            </div>
            
            {/* Navigation */}
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                className="text-gray-300 hover:text-white transition-colors rounded-2xl"
                onClick={() => navigate("/login")}
              >
                Login
              </Button>
              <Button
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-2xl transition-transform duration-200 hover:translate-y-[-1px] hover:ring-1 hover:ring-primary/20"
                onClick={() => navigate("/register")}
              >
                Get Started
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-grow pt-16">
        {children}
      </main>

      {/* Footer */}
      <NewFooter />
    </div>
  );
} 