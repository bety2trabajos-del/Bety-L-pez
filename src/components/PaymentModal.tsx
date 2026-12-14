import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { ClientAccount, PaymentFrequency } from '../types';
import {
  calculateNextDate,
  formatCurrency,
  getClientSummary,
  getTodayISO,
} from '../utils/format';

interface PaymentModalProps {
  client: ClientAccount;
  onClose: () => void;
  onConfirmPayment: (payload: {
    amount: number;
    date: string;
    note: string;
    nextPaymentDate: string;
    frequency: PaymentFrequency;
  }) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  client,
  onClose,
  onConfirmPayment,
}) => {
  const summary = getClientSummary(client);
  const today = getTodayISO();

  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [frequency, setFrequency] = useState<PaymentFrequency>(client.frequency);
  const [nextDate, setNextDate] = useState(() =>
    calculateNextDate(today, client.frequency, client.nextPaymentDate)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (frequency !== 'personalizada') {
      setNextDate(calculateNextDate(date, frequency));
    }
  }, [date, frequency]);

  const parsedAmount = parseFloat(amountStr) || 0;
  const projectedBalance = Math.max(0, Math.round((summary.balance - parsedAmount) * 100) / 100);
  const willSettle = parsedAmount > 0 && projectedBalance <= 0.009;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Ingresa un monto de abono mayor a $0.00.');
      return;
    }
    if (parsedAmount > summary.balance + 0.01) {
      setError(`El abono no puede ser mayor al saldo pendiente (${formatCurrency(summary.balance)}).`);
      return;
    }
    onConfirmPayment({
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      note: note.trim(),
      nextPaymentDate: nextDate,
      frequency,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        {/* Drag Handle (Mobile) */}
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 id="payment-modal-title" className="text-lg font-bold text-slate-900 font-display">
              Registrar Abono
            </h3>
            <p className="text-xs text-slate-500">
              {client.name} · Saldo actual:{' '}
              <strong className="text-slate-900 tabular-nums">{formatCurrency(summary.balance)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Amount Input */}
          <div>
            <label htmlFor="abono-monto" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Monto que abona hoy
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                $
              </span>
              <input
                id="abono-monto"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                autoFocus
                placeholder="0.00"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[52px] pl-9 pr-4 rounded-xl border border-slate-300 text-xl font-bold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
              />
            </div>

            {/* Quick Amount Buttons */}
            <div className="mt-2 flex flex-wrap gap-2">
              {[200, 500].filter((v) => v < summary.balance).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAmountStr(String(preset));
                    setError(null);
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 tabular-nums cursor-pointer"
                >
                  {formatCurrency(preset)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setAmountStr(summary.balance.toFixed(2));
                  setError(null);
                }}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 tabular-nums cursor-pointer"
              >
                Liquidar todo ({formatCurrency(summary.balance)})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="abono-fecha" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Fecha del abono
              </label>
              <input
                id="abono-fecha"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="abono-nota" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nota (opcional)
              </label>
              <input
                id="abono-nota"
                type="text"
                placeholder="Ej. Efectivo, Transferencia"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
          </div>

          {/* Next Payment Date Projection */}
          {willSettle ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-2.5 text-emerald-900">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs sm:text-sm font-medium">
                Con este abono el saldo queda en <strong>$0.00</strong> y la cuenta se marcará como <strong>Liquidada</strong>.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Nuevo saldo restante:</span>
                <strong className="text-sm text-slate-900 tabular-nums">
                  {formatCurrency(projectedBalance)}
                </strong>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Esquema de cobro
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as PaymentFrequency)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900"
                  >
                    <option value="semanal">Semanal (+7 días)</option>
                    <option value="quincenal">Quincenal (+15 días)</option>
                    <option value="mensual">Mensual (+30 días)</option>
                    <option value="personalizada">Fecha manual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Siguiente fecha de cobro
                  </label>
                  <input
                    type="date"
                    value={nextDate}
                    onChange={(e) => {
                      setNextDate(e.target.value);
                      setFrequency('personalizada');
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-2 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-[2] min-h-[48px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
            >
              Confirmar abono
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
