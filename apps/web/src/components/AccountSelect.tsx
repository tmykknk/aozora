'use client';

import { ACCOUNT_CATEGORY_LABELS, type AccountCategory, DEFAULT_ACCOUNTS } from '@aozora/shared';
import React from 'react';

interface AccountSelectProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  className?: string;
  required?: boolean;
}

const CATEGORIES: AccountCategory[] = ['assets', 'liabilities', 'equity', 'revenue', 'expense'];

export function AccountSelect({ value, onChange, id, className, required }: AccountSelectProps) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      className={`rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 ${className ?? ''}`}
    >
      <option value="">科目を選択してください</option>
      {CATEGORIES.map((category) => {
        const accounts = DEFAULT_ACCOUNTS.filter((acc) => acc.category === category);
        return (
          <optgroup key={category} label={`-- ${ACCOUNT_CATEGORY_LABELS[category]} --`}>
            {accounts.map((acc) => (
              <option key={acc.code} value={acc.code}>
                {acc.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}
