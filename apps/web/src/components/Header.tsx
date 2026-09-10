'use client';

import { LogOut } from 'lucide-react';

export type TabType = 'journal' | 'reports' | 'export';
interface HeaderProps {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  onLogout: () => void;
}

const tabs: { id: TabType; number: string; label: string }[] = [
  { id: 'journal', number: '01', label: '仕訳帳' },
  { id: 'reports', number: '02', label: '決算書' },
  { id: 'export', number: '03', label: 'CSV出力' },
];

export function Header({ currentTab, onTabChange, onLogout }: HeaderProps) {
  return (
    <header>
      <div className="mx-auto max-w-3xl px-layout-x pt-section sm:px-layout-x-wide sm:pt-12">
        <div className="flex items-start justify-between gap-4 pb-8">
          <div>
            <h1 className="text-2xl text-foreground sm:text-3xl">あおぞら申告</h1>
            <p className="mt-2 text-xs text-foreground-muted">日々の記録を、整える。</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="ログアウト"
            className="flex items-center gap-2 px-2 text-xs text-foreground-muted hover:text-primary"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">ログアウト</span>
          </button>
        </div>
        <nav aria-label="メインナビゲーション" className="flex gap-6 sm:gap-12">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={currentTab === tab.id ? 'page' : undefined}
              className={`flex items-center gap-2 border-b py-4 text-sm ${currentTab === tab.id ? 'border-primary text-primary' : 'border-transparent text-foreground-muted hover:text-foreground'}`}
            >
              <span className="font-display text-micro">{tab.number}</span>
              {tab.label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
