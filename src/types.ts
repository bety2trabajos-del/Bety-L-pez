export type PaymentFrequency = 'semanal' | 'quincenal' | 'mensual' | 'personalizada';

export interface SaleItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface SaleTransaction {
  id: string;
  type: 'sale';
  date: string; // YYYY-MM-DD
  items: SaleItem[];
  total: number;
  note?: string;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  type: 'payment';
  date: string; // YYYY-MM-DD
  amount: number;
  note?: string;
  createdAt: string;
}

export type Transaction = SaleTransaction | PaymentTransaction;

export interface ClientAccount {
  id: string;
  name: string;
  countryCode: string;
  phone: string;
  frequency: PaymentFrequency;
  nextPaymentDate: string; // YYYY-MM-DD
  transactions: Transaction[];
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type UrgencyStatus = 'overdue' | 'today' | 'upcoming' | 'current' | 'settled';

export interface ClientSummary {
  totalSales: number;
  totalPayments: number;
  balance: number;
  isSettled: boolean;
  urgencyStatus: UrgencyStatus;
  urgencyLabel: string;
  daysDiff: number;
}

export interface AppData {
  clients: ClientAccount[];
  whatsappTemplate: string;
  initialized: boolean;
}

export type MainTab = 'collections' | 'clients' | 'new-sale';
