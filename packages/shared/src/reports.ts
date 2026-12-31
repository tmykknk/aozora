import { DEFAULT_ACCOUNTS } from './accounts.js';
import type {
  AccountBalance,
  BalanceSheet,
  JournalEntry,
  MonthlySales,
  ProfitAndLossStatement,
} from './types.js';

/**
 * 期間内の仕訳一覧から損益計算書（PL）を集計する
 */
export function calculateProfitAndLoss(
  entries: JournalEntry[],
  fiscalYear: string,
): ProfitAndLossStatement {
  const debitTotals = new Map<string, number>();
  const creditTotals = new Map<string, number>();

  for (const entry of entries) {
    debitTotals.set(
      entry.debitAccount,
      (debitTotals.get(entry.debitAccount) ?? 0) + entry.debitAmount,
    );
    creditTotals.set(
      entry.creditAccount,
      (creditTotals.get(entry.creditAccount) ?? 0) + entry.creditAmount,
    );
  }

  const revenueAccounts: AccountBalance[] = [];
  let revenueTotal = 0;

  const expenseAccounts: AccountBalance[] = [];
  let expenseTotal = 0;

  for (const account of DEFAULT_ACCOUNTS) {
    const debit = debitTotals.get(account.code) ?? 0;
    const credit = creditTotals.get(account.code) ?? 0;

    if (account.category === 'revenue') {
      // 収益: 貸方 - 借方
      const amount = credit - debit;
      if (amount !== 0 || credit > 0 || debit > 0) {
        revenueAccounts.push({
          accountCode: account.code,
          accountName: account.name,
          category: 'revenue',
          amount,
        });
      }
      revenueTotal += amount;
    } else if (account.category === 'expense') {
      // 費用: 借方 - 貸方
      const amount = debit - credit;
      if (amount !== 0 || debit > 0 || credit > 0) {
        expenseAccounts.push({
          accountCode: account.code,
          accountName: account.name,
          category: 'expense',
          amount,
        });
      }
      expenseTotal += amount;
    }
  }

  const netIncome = revenueTotal - expenseTotal;

  return {
    fiscalYear,
    revenueAccounts,
    revenueTotal,
    expenseAccounts,
    expenseTotal,
    netIncome,
  };
}

/**
 * 期間内の仕訳一覧から貸借対照表（BS）を集計する
 */
export function calculateBalanceSheet(
  entries: JournalEntry[],
  fiscalYear: string,
  asOfDate: string,
): BalanceSheet {
  const debitTotals = new Map<string, number>();
  const creditTotals = new Map<string, number>();

  for (const entry of entries) {
    debitTotals.set(
      entry.debitAccount,
      (debitTotals.get(entry.debitAccount) ?? 0) + entry.debitAmount,
    );
    creditTotals.set(
      entry.creditAccount,
      (creditTotals.get(entry.creditAccount) ?? 0) + entry.creditAmount,
    );
  }

  const assetAccounts: AccountBalance[] = [];
  let assetTotal = 0;

  const liabilityAccounts: AccountBalance[] = [];
  let liabilityTotal = 0;

  const equityAccounts: AccountBalance[] = [];
  let equityTotal = 0;

  let totalRevenue = 0;
  let totalExpenses = 0;

  for (const account of DEFAULT_ACCOUNTS) {
    const debit = debitTotals.get(account.code) ?? 0;
    const credit = creditTotals.get(account.code) ?? 0;

    switch (account.category) {
      case 'assets': {
        // 資産: 借方 - 貸方
        const amount = debit - credit;
        if (amount !== 0 || debit > 0 || credit > 0) {
          assetAccounts.push({
            accountCode: account.code,
            accountName: account.name,
            category: 'assets',
            amount,
          });
        }
        assetTotal += amount;
        break;
      }
      case 'liabilities': {
        // 負債: 貸方 - 借方
        const amount = credit - debit;
        if (amount !== 0 || credit > 0 || debit > 0) {
          liabilityAccounts.push({
            accountCode: account.code,
            accountName: account.name,
            category: 'liabilities',
            amount,
          });
        }
        liabilityTotal += amount;
        break;
      }
      case 'equity': {
        // 純資産: 貸方 - 借方
        const amount = credit - debit;
        if (amount !== 0 || credit > 0 || debit > 0) {
          equityAccounts.push({
            accountCode: account.code,
            accountName: account.name,
            category: 'equity',
            amount,
          });
        }
        equityTotal += amount;
        break;
      }
      case 'revenue': {
        totalRevenue += credit - debit;
        break;
      }
      case 'expense': {
        totalExpenses += debit - credit;
        break;
      }
    }
  }

  const netIncome = totalRevenue - totalExpenses;
  const totalEquityAndLiabilities = liabilityTotal + equityTotal + netIncome;
  const isBalanced = assetTotal === totalEquityAndLiabilities;

  return {
    fiscalYear,
    asOfDate,
    assetAccounts,
    assetTotal,
    liabilityAccounts,
    liabilityTotal,
    equityAccounts,
    equityTotal,
    netIncome,
    totalEquityAndLiabilities,
    isBalanced,
  };
}

/**
 * 月別売上を集計する（青色申告決算書2ページ転記用）
 * 収益科目の貸方−借方を取引日の月ごとに合計する
 */
export function calculateMonthlySales(entries: JournalEntry[], fiscalYear: string): MonthlySales {
  const revenueCodes = new Set<string>(
    DEFAULT_ACCOUNTS.filter((account) => account.category === 'revenue').map(
      (account) => account.code,
    ),
  );
  const amounts = new Array<number>(12).fill(0);

  for (const entry of entries) {
    const month = Number(entry.entryDate.slice(5, 7));
    if (month < 1 || month > 12) continue;
    if (revenueCodes.has(entry.creditAccount)) {
      amounts[month - 1] += entry.creditAmount;
    }
    if (revenueCodes.has(entry.debitAccount)) {
      amounts[month - 1] -= entry.debitAmount;
    }
  }

  const months = amounts.map((amount, index) => ({ month: index + 1, amount }));
  return {
    fiscalYear,
    months,
    total: amounts.reduce((sum, amount) => sum + amount, 0),
  };
}
