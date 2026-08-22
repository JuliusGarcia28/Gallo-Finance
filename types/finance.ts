export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: number;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string;
  created_at: string;
}

export interface Debt {
  id: number;
  name: string;
  creditor: string;
  initial_amount: number;
  current_balance: number;
  interest_rate: number;
  due_date: string | null;
  created_at: string;
}

export interface DebtPayment {
  id: number;
  debt_id: number;
  amount: number;
  date: string;
  note: string;
}

export interface Category {
  id: number;
  name: string;
  type: TransactionType;
  color: string;
}

export interface DashboardSummary {
  income: number;
  expenses: number;
  balance: number;
  debts: number;
}