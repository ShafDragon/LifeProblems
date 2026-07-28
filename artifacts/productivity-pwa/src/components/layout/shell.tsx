import { Link, useLocation } from 'wouter';
import { Settings, LayoutGrid, Timer, CheckSquare, BarChart2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ShellProps {
  children: React.ReactNode;
}

export function Shell({ children }: ShellProps) {
  const [location] = useLocation();

  const navItems = [
    { href: '/', icon: LayoutGrid, label: 'Dashboard' },
    { href: '/pomodoro', icon: Timer, label: 'Focus' },
    { href: '/todo', icon: CheckSquare, label: 'To-Do' },
    { href: '/insights', icon: BarChart2, label: 'Insights' },
  ];

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background text-foreground safe-areas">
      {/* Top Header */}
      <header className="flex-none h-14 flex items-center justify-end px-4">
        {location !== '/settings' && (
          <Link href="/settings" className="p-2 -mr-2 text-muted-foreground hover:text-foreground transition-colors active:scale-95">
            <Settings className="w-6 h-6" />
          </Link>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-y-auto pb-20 px-4">
        {children}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 h-20 bg-background/80 backdrop-blur-lg border-t border-border z-50 px-2 pb-safe">
        <div className="h-16 flex items-center justify-around max-w-md mx-auto">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center w-16 h-full gap-1 transition-colors active:scale-95",
                  isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"
                )}
              >
                <Icon className={cn("w-6 h-6", isActive ? "stroke-[2.5px]" : "stroke-2")} />
                <span className="text-[10px] font-medium tracking-wide">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
