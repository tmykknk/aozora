'use client';

import { BookOpen, Download, LogOut, PieChart } from 'lucide-react';
import React from 'react';

export type TabType = 'journal' | 'reports' | 'export';

interface HeaderProps {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  onLogout: () => void;
}

export function Header({ currentTab, onTabChange, onLogout }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center space-x-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-600 text-white shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800">
              あおぞら申告 <span className="text-xs font-normal text-sky-600 font-mono">MVP</span>
            </h1>
            <p className="text-xs text-slate-500">個人事業主向け 複式簿記・青色申告</p>
          </div>
        </div>

        {/* ナビゲーションタブ */}
        <nav className="order-3 flex w-full overflow-x-auto whitespace-nowrap sm:order-none sm:w-auto space-x-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => onTabChange('journal')}
            className={`flex items-center space-x-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
              currentTab === 'journal'
                ? 'bg-white text-sky-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>仕訳帳</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('reports')}
            className={`flex items-center space-x-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
              currentTab === 'reports'
                ? 'bg-white text-sky-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PieChart className="h-4 w-4" />
            <span>BS / PL 決算書</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('export')}
            className={`flex items-center space-x-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${
              currentTab === 'export'
                ? 'bg-white text-sky-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Download className="h-4 w-4" />
            <span>CSV出力</span>
          </button>
        </nav>

        {/* ログアウトボタン */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onLogout}
            title="ログアウト"
            className="flex items-center space-x-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-red-600 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">ログアウト</span>
          </button>
        </div>
      </div>
    </header>
  );
}
