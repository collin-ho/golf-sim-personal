'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { Route } from 'next';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

type NavItem = {
  href: string;
  label: string;
  disabled?: boolean;
};

const HamburgerIcon = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

export function Sidebar({ isOpen: _isOpen, onClose: _onClose }: SidebarProps) {
  const pathname = usePathname();
  const [isHovered, setIsHovered] = useState(false);

  const navItems: NavItem[] = [
    { href: '/', label: 'Dashboard' },
    { href: '/drills', label: 'Drill Bank' },
    { href: '/sessions', label: 'Practice Sessions' },
    { href: '/rounds', label: 'Rounds' },
    { href: '/trends', label: 'Trends', disabled: true },
    { href: '/settings', label: 'Settings', disabled: true },
  ];

  return (
    <>
      {/* Hamburger Button - Always visible, floating at top-left */}
      <div
        className="fixed top-4 left-4 z-50"
        onMouseEnter={() => setIsHovered(true)}
      >
        <button
          className="p-2.5 rounded-lg bg-neutral-900/80 backdrop-blur-sm text-neutral-400 hover:text-white hover:bg-neutral-800/80 transition-all duration-200 shadow-lg"
        >
          <HamburgerIcon />
        </button>
      </div>

      {/* Floating Sidebar - Only visible on hover */}
      {isHovered && (
        <div
          className="fixed top-4 left-4 z-40 w-64 bg-neutral-900/95 backdrop-blur-xl rounded-2xl border border-neutral-800/50 shadow-2xl overflow-hidden"
          style={{
            maxHeight: 'calc(100vh - 2rem)',
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <div className="flex flex-col h-full">
            {/* Header */}
            <div className="px-4 py-4 border-b border-neutral-800/50">
              <div className="flex items-center gap-3">
                <div className="text-neutral-400">
                  <HamburgerIcon />
                </div>
                <span className="text-sm font-semibold text-white">
                  FSX Practice
                </span>
              </div>
            </div>

            {/* Navigation Items */}
            <nav className="flex-1 py-2 px-2 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = pathname === item.href;

                if (item.disabled) {
                  return (
                    <div
                      key={item.href}
                      className="flex items-center justify-between px-3 py-2.5 my-0.5 rounded-lg text-neutral-600 cursor-not-allowed"
                    >
                      <span className="text-sm">
                        {item.label}
                      </span>
                      <span className="text-xs bg-neutral-800 px-2 py-0.5 rounded text-neutral-500">
                        Soon
                      </span>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href as Route}
                    className={`flex items-center px-3 py-2.5 my-0.5 rounded-lg transition-all duration-200 ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                        : 'text-neutral-300 hover:bg-neutral-800/80 hover:text-white'
                    }`}
                  >
                    <span className="text-sm">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {/* Bottom Section */}
            <div className="px-4 py-3 border-t border-neutral-800/50">
              <div className="text-xs text-neutral-600">
                Version v0.17
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
