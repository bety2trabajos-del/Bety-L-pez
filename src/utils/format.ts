import { ClientAccount, ClientSummary, PaymentFrequency } from '../types';

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return safe < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatCurrencyPlain(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDaysISO(dateISO: string, days: number): string {
  const dt = parseISODate(dateISO);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFrequencyDays(frequency: PaymentFrequency): number {
  switch (frequency) {
    case 'semanal':
      return 7;
    case 'quincenal':
      return 15;
    case 'mensual':
      return 30;
    default:
      return 7;
  }
}

export function getFrequencyLabel(frequency: PaymentFrequency): string {
  switch (frequency) {
    case 'semanal':
      return 'Semanal';
    case 'quincenal':
      return 'Quincenal';
    case 'mensual':
      return 'Mensual';
    case 'personalizada':
      return 'Personalizado';
  }
}

export function calculateNextDate(
  baseDateISO: string,
  frequency: PaymentFrequency,
  customDate?: string
): string {
  if (frequency === 'personalizada') {
    return customDate && /^\d{4}-\d{2}-\d{2}$/.test(customDate)
      ? customDate
      : addDaysISO(baseDateISO, 7);
  }
  return addDaysISO(baseDateISO, getFrequencyDays(frequency));
}

export function diffDaysFromToday(dateISO: string): number {
  const today = parseISODate(getTodayISO());
  const target = parseISODate(dateISO);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

const SHORT_MONTHS = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const FULL_MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function formatShortDate(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export function formatFullDate(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  return `${d} de ${FULL_MONTHS[m - 1]} de ${y}`;
}

export function formatRelativeDate(dateISO: string): string {
  const diff = diffDaysFromToday(dateISO);
  if (diff === 0) return `Hoy (${formatShortDate(dateISO)})`;
  if (diff === 1) return `Mañana (${formatShortDate(dateISO)})`;
  if (diff === -1) return `Ayer (${formatShortDate(dateISO)})`;
  return formatShortDate(dateISO);
}

export function sanitizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function validatePhone(countryCode: string, phone: string): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  const cc = sanitizeDigits(countryCode || '+52');
  const num = sanitizeDigits(phone);
  if (!cc) {
    return { valid: false, cleaned: '', error: 'Ingresa el código de país (ej. +52).' };
  }
  if (num.length < 7) {
    return { valid: false, cleaned: '', error: 'El teléfono debe tener al menos 7 dígitos.' };
  }
  if (num.length > 15) {
    return { valid: false, cleaned: '', error: 'El número telefónico es demasiado largo.' };
  }
  return { valid: true, cleaned: `${cc}${num}` };
}

export function formatPhoneDisplay(countryCode: string, phone: string): string {
  const cc = countryCode.startsWith('+') ? countryCode : `+${sanitizeDigits(countryCode)}`;
  const digits = sanitizeDigits(phone);
  if (digits.length === 10) {
    return `${cc} ${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`;
  }
  return `${cc} ${digits}`;
}

export function getClientSummary(client: ClientAccount): ClientSummary {
  const totalSales = client.transactions.reduce((acc, tx) => {
    return tx.type === 'sale' ? acc + tx.total : acc;
  }, 0);
  const totalPayments = client.transactions.reduce((acc, tx) => {
    return tx.type === 'payment' ? acc + tx.amount : acc;
  }, 0);
  const rawBalance = Math.max(0, Math.round((totalSales - totalPayments) * 100) / 100);
  const isSettled = rawBalance <= 0.009;
  const daysDiff = diffDaysFromToday(client.nextPaymentDate);

  if (isSettled) {
    return {
      totalSales,
      totalPayments,
      balance: 0,
      isSettled: true,
      urgencyStatus: 'settled',
      urgencyLabel: 'Cuenta liquidada',
      daysDiff,
    };
  }

  if (daysDiff < 0) {
    const overdueDays = Math.abs(daysDiff);
    return {
      totalSales,
      totalPayments,
      balance: rawBalance,
      isSettled: false,
      urgencyStatus: 'overdue',
      urgencyLabel: `Vencido hace ${overdueDays} ${overdueDays === 1 ? 'día' : 'días'}`,
      daysDiff,
    };
  }

  if (daysDiff === 0) {
    return {
      totalSales,
      totalPayments,
      balance: rawBalance,
      isSettled: false,
      urgencyStatus: 'today',
      urgencyLabel: 'Cobro programado hoy',
      daysDiff,
    };
  }

  if (daysDiff <= 3) {
    return {
      totalSales,
      totalPayments,
      balance: rawBalance,
      isSettled: false,
      urgencyStatus: 'upcoming',
      urgencyLabel: `En ${daysDiff} ${daysDiff === 1 ? 'día' : 'días'}`,
      daysDiff,
    };
  }

  return {
    totalSales,
    totalPayments,
    balance: rawBalance,
    isSettled: false,
    urgencyStatus: 'current',
    urgencyLabel: 'Al corriente',
    daysDiff,
  };
}

export function buildReminderMessage(client: ClientAccount, template: string): string {
  const summary = getClientSummary(client);
  const freqText =
    client.frequency === 'personalizada'
      ? 'programado'
      : client.frequency;
  const dateText = formatFullDate(client.nextPaymentDate);
  const balanceText = formatCurrencyPlain(summary.balance);

  return template
    .replace(/\[Nombre del Cliente\]/gi, client.name.trim())
    .replace(/\[semanal\/quincenal\]/gi, freqText)
    .replace(/\[Frecuencia\]/gi, freqText)
    .replace(/\[Fecha de pago\]/gi, dateText)
    .replace(/\[Saldo Restante\]/gi, balanceText);
}

export function buildWhatsAppReminderUrl(client: ClientAccount, template: string): string {
  const { cleaned } = validatePhone(client.countryCode, client.phone);
  const text = buildReminderMessage(client, template);
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(text)}`;
}

export function buildStatementMessage(client: ClientAccount): string {
  const summary = getClientSummary(client);
  const sales = client.transactions
    .filter((tx) => tx.type === 'sale')
    .sort((a, b) => a.date.localeCompare(b.date));
  const payments = client.transactions
    .filter((tx) => tx.type === 'payment')
    .sort((a, b) => a.date.localeCompare(b.date));

  const lines: string[] = [
    `Hola *${client.name}*, te comparto tu *Estado de Cuenta* actualizado:`,
    '',
    '*Productos / Compras:*',
  ];

  if (sales.length === 0) {
    lines.push('- Sin compras registradas');
  } else {
    sales.forEach((sale) => {
      lines.push(`• ${formatShortDate(sale.date)}:`);
      sale.items.forEach((item) => {
        const sub = item.quantity * item.unitPrice;
        lines.push(`  - ${item.quantity}x ${item.name} (${formatCurrency(sub)})`);
      });
    });
  }

  lines.push('');
  lines.push('*Abonos Realizados:*');
  if (payments.length === 0) {
    lines.push('- Sin abonos registrados aún');
  } else {
    payments.forEach((p) => {
      const note = p.note ? ` (${p.note})` : '';
      lines.push(`• ${formatShortDate(p.date)}: ${formatCurrency(p.amount)}${note}`);
    });
  }

  lines.push('');
  lines.push(`Total de compras: ${formatCurrency(summary.totalSales)}`);
  lines.push(`Total abonado: ${formatCurrency(summary.totalPayments)}`);
  lines.push(`*Saldo restante: ${formatCurrency(summary.balance)}*`);

  if (!summary.isSettled) {
    lines.push(`Próximo pago (${getFrequencyLabel(client.frequency).toLowerCase()}): ${formatFullDate(client.nextPaymentDate)}`);
  } else {
    lines.push('Estado: *Cuenta liquidada*');
  }

  lines.push('');
  lines.push('¡Muchas gracias por tu preferencia!');

  return lines.join('\n');
}

export function buildWhatsAppStatementUrl(client: ClientAccount): string {
  const { cleaned } = validatePhone(client.countryCode, client.phone);
  const text = buildStatementMessage(client);
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(text)}`;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
