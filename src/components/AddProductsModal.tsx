import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ClientAccount, PaymentFrequency, SaleItem } from '../types';
import {
  calculateNextDate,
  formatCurrency,
  generateId,
  getClientSummary,
  getTodayISO,
} from '../utils/format';

interface AddProductsModalProps {
  client: ClientAccount;
  onClose: () => void;
  onConfirmAddProducts: (payload: {
    items: SaleItem[];
    total: number;
    date: string;
    initialPayment: number;
    nextPaymentDate: string;
  }) => void;
}

interface DraftItem {
  id: string;
  name: string;
  quantity: string;
  unitPrice: string;
}

export const AddProductsModal: React.FC<AddProductsModalProps> = ({
  client,
  onClose,
  onConfirmAddProducts,
}) => {
  const summary = getClientSummary(client);
  const today = getTodayISO();

  const [items, setItems] = useState<DraftItem[]>([
    { id: generateId('item'), name: '', quantity: '1', unitPrice: '' },
  ]);
  const [date, setDate] = useState(today);
  const [initialPaymentStr, setInitialPaymentStr] = useState('0');
  const [nextDate, setNextDate] = useState(() =>
    summary.isSettled
      ? calculateNextDate(today, client.frequency as PaymentFrequency)
      : client.nextPaymentDate
  );
  const [error, setError] = useState<string | null>(null);

  const saleTotal = useMemo(() => {
    return items.reduce((acc, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const price = parseFloat(item.unitPrice) || 0;
      return acc + qty * price;
    }, 0);
  }, [items]);

  const initialPayment = Math.max(0, parseFloat(initialPaymentStr) || 0);
  const projectedBalance = Math.max(
    0,
    Math.round((summary.balance + saleTotal - initialPayment) * 100) / 100
  );

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      { id: generateId('item'), name: '', quantity: '1', unitPrice: '' },
    ]);
  };

  const removeItemRow = (id: string) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const updateItem = (id: string, field: keyof DraftItem, value: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedItems: SaleItem[] = [];
    for (const item of items) {
      const name = item.name.trim();
      const qty = parseFloat(item.quantity);
      const price = parseFloat(item.unitPrice);
      if (!name) {
        setError('Escribe el nombre de todos los productos agregados.');
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        setError(`Revisa la cantidad de "${name}".`);
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        setError(`Ingresa el precio unitario de "${name}".`);
        return;
      }
      cleanedItems.push({
        id: item.id,
        name,
        quantity: qty,
        unitPrice: Math.round(price * 100) / 100,
      });
    }

    if (initialPayment > summary.balance + saleTotal + 0.01) {
      setError('El abono inicial no puede superar el total acumulado.');
      return;
    }

    onConfirmAddProducts({
      items: cleanedItems,
      total: Math.round(saleTotal * 100) / 100,
      date,
      initialPayment: Math.round(initialPayment * 100) / 100,
      nextPaymentDate: nextDate,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-products-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 id="add-products-title" className="text-lg font-bold text-slate-900 font-display">
              Agregar Productos a la Cuenta
            </h3>
            <p className="text-xs text-slate-500">
              {client.name} · Saldo previo:{' '}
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

          <div className="space-y-3">
            {items.map((item, idx) => {
              const sub = (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
              return (
                <div
                  key={item.id}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600">
                      Producto {idx + 1}
                    </span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItemRow(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer py-1 px-2"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Quitar</span>
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Nombre del producto (ej. Blusa talla M)"
                    value={item.name}
                    onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
                  />

                  <div className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-4">
                      <label className="block text-[11px] text-slate-500 mb-0.5">Cant.</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={item.quantity}
                        onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 tabular-nums"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="block text-[11px] text-slate-500 mb-0.5">Precio u.</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={item.unitPrice}
                        onChange={(e) => updateItem(item.id, 'unitPrice', e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 tabular-nums"
                      />
                    </div>
                    <div className="col-span-4 text-right">
                      <span className="block text-[11px] text-slate-500 mb-0.5">Subtotal</span>
                      <span className="inline-flex items-center min-h-[44px] text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(sub)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={addItemRow}
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-dashed border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>Agregar otro producto</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha de compra</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Abono inicial (opcional)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={initialPaymentStr}
                onChange={(e) => setInitialPaymentStr(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
              />
            </div>
          </div>

          {summary.isSettled && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Próxima fecha de cobro
              </label>
              <input
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
              />
            </div>
          )}

          {/* Totals Summary */}
          <div className="rounded-xl bg-slate-900 text-white p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Total de esta nueva compra:</span>
              <span className="font-semibold text-white tabular-nums">{formatCurrency(saleTotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm font-bold pt-1 border-t border-slate-700">
              <span>Nuevo saldo total del cliente:</span>
              <span className="text-lg text-emerald-400 tabular-nums">{formatCurrency(projectedBalance)}</span>
            </div>
          </div>

          <div className="pt-1 flex gap-2.5">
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
              Sumar a la cuenta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
