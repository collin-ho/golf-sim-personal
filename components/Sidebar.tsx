'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Target, Activity, TrendingUp, Settings } from 'lucide-react';
import { useState } from 'react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
};

export function Sidebar({ isOpen: _isOpen, onClose: _onClose }: SidebarProps) {
  const pathname = usePathname();
  const [isHovered, setIsHovered] = useState(false);

  const navItems: NavItem[] = [
    { href: '/', label: 'Dashboard', icon: Home },
    { href: '/sessions', label: 'Practice Sessions', icon: Target },
    { href: '/rounds', label: 'Rounds', icon: Activity },
    { href: '/trends', label: 'Trends', icon: TrendingUp, disabled: true },
    { href: '/settings', label: 'Settings', icon: Settings, disabled: true },
  ];

  return (
    <div
      className={`fixed top-0 left-0 h-screen bg-slate-800 border-r border-slate-700 z-50 transition-all duration-300 ease-in-out ${
        isHovered ? 'w-60' : 'w-16'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex flex-col h-full">
        {/* Logo/Title Area */}
        <div className="h-16 flex items-center justify-center border-b border-slate-700">
          <div className="text-slate-100 font-bold text-sm whitespace-nowrap overflow-hidden">
            {isHovered ? 'FSX Practice' : 'FSX'}
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 py-4">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            if (item.disabled) {
              return (
                <div
                  key={item.href}
                  className="flex items-center gap-3 px-4 py-3 text-slate-500 cursor-not-allowed"
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  {isHovered && (
                    <span className="text-sm whitespace-nowrap overflow-hidden flex items-center gap-2">
                      {item.label}
                      <span className="text-xs bg-slate-700 px-1.5 py-0.5 rounded">
                        Soon
                      </span>
                    </span>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {isHovered && (
                  <span className="text-sm whitespace-nowrap overflow-hidden">
                    {item.label}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Section (optional user info area) */}
        <div className="h-16 border-t border-slate-700 flex items-center justify-center">
          <div className="text-xs text-slate-500">
            {isHovered ? 'v0.14.0' : 'v14'}
          </div>
        </div>
      </div>
    </div>
  );
}
