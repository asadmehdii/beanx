import { ReactNode } from "react";
import Header from "./Header";
import NewFooter from "./NewFooter";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[64px]">
        {children}
      </main>
      <NewFooter />
    </div>
  );
}
