import { ReactNode } from "react";
import { Link } from "wouter";
import { LucideVideo } from "lucide-react";
import BeanXLogo from "./BeanXLogo";

interface AuthLayoutProps {
  children: ReactNode;
  title: string;
  subtitle: string;
  type: 'login' | 'register';
}

export default function AuthLayout({ children, title, subtitle, type }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-gray-950 via-gray-900 to-blue-950/40">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <BeanXLogo height={48} className="mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-white">
            Welcome to BeanX
          </h2>
          <p className="mt-2 text-sm text-gray-400">
            Sign in to continue to your account
          </p>
        </div>
        <div className="mt-8 bg-black/50 backdrop-blur-sm border border-blue-500/20 py-8 px-4 shadow-[0_8px_30px_rgb(0,0,0,0.12)] sm:rounded-2xl sm:px-10">
          {children}
        </div>
        <div className="text-center">
          {type === "login" ? (
            <p className="text-sm text-gray-400">
              Don't have an account?{" "}
              <Link to="/register" className="font-medium text-blue-500 hover:text-blue-400">
                Sign up
              </Link>
            </p>
          ) : (
            <p className="text-sm text-gray-400">
              Already have an account?{" "}
              <Link to="/login" className="font-medium text-blue-500 hover:text-blue-400">
                Sign in
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}