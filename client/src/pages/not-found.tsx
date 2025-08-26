import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-black bg-opacity-90">
      <Card className="w-full max-w-md mx-4 dark-card glass-effect-dark border-glow relative z-10">
        <CardContent className="pt-6 relative z-20">
          <div className="flex mb-4 gap-2 items-center">
            <AlertCircle className="h-8 w-8 text-red-400" />
            <h1 className="text-2xl font-bold text-gray-100">404 Page Not Found</h1>
          </div>

          <p className="mt-4 text-sm text-gray-300">
            The page you're looking for doesn't exist or has been moved.
          </p>
          
          <div className="mt-6">
            <Link href="/">
              <a className="inline-flex items-center px-4 py-2 bg-gray-900 rounded-md border border-gray-700 text-gray-200 hover:bg-gray-800 transition duration-200">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Home
              </a>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
