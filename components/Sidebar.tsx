'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

type NavItem = {
  href: string;
  label: string;
  icon: string;
  disabled?: boolean;
};

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();

  const navItems: NavItem[] = [
    { href: '/', label: '🏠 Dashboard', icon: '🏠' },
    { href: '/sessions', label: '⛳ Practice Sessions', icon: '⛳' },
    { href: '/rounds', label: '🏌️ Rounds', icon: '🏌️' },
    { href: '/trends', label: '📈 Trends', icon: '📈', disabled: true },
    { href: '/settings', label: '⚙️ Settings', icon: '⚙️', disabled: true },
  ];

  return (
    <>
      {/* Backdrop overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed top-0 left-0 h-full w-64 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-bold text-gray-900">Navigation</h2>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl"
              aria-label="Close sidebar"
            >
              ×
            </button>
          </div>

          <nav className="space-y-2">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              const isDisabled = item.disabled;

              if (isDisabled) {
                return (
                  <div
                    key={item.href}
                    className="block px-4 py-3 rounded-lg transition-colors text-gray-400 cursor-not-allowed"
                  >
                    <span className="flex items-center gap-3">
                      <span className="text-xl">{item.icon}</span>
                      <span>{item.label.replace(/^[^\s]+ /, '')}</span>
                      <span className="ml-auto text-xs bg-gray-200 px-2 py-0.5 rounded">
                        Soon
                      </span>
                    </span>
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href as any}
                  onClick={onClose}
                  className={`block px-4 py-3 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-green-500 text-white font-medium'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="text-xl">{item.icon}</span>
                    <span>{item.label.replace(/^[^\s]+ /, '')}</span>
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
}

