import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { ClientAccount, PaymentFrequency, SaleItem } from '../types';
import {
  calculateNextDate,
  formatCurrency,
  formatFullDate,
  formatPhoneDisplay,
  generateId,
  getClientSummary,
  getTodayISO,
  sanitizeDigits,
  validatePhone,
} from '../utils/format';

interface NewSaleViewProps {
  clients: ClientAccount[];
  onCreateSale: (payload: {
    mode: 'new' | 'existing';
    existingClientId?: string;
    name: string;
    countryCode: string;
    phone: string;
    items: SaleItem[];
    total: number;
    initialPayment: number;
    saleDate: string;
    frequency: PaymentFrequency;
    nextPaymentDate: string;
  }) => void;
  onCancel: () => void;
}

interface DraftItem {
  id: string;
  name: string;
  quantity: string;
  unitPrice: string;
}

export const NewSaleView: React.FC<NewSaleViewProps> = ({
  clients,
  onCreateSale,
  onCancel,
}) => {
  const today = getTodayISO();
  const [mode, setMode] = useState<'new' | 'existing'>(clients.length > 0 ? 'new' : 'new');
  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id || '');
  const [clientSearch, setClientSearch] = useState('');

  // New client fields
  const [name, setName] = useState('');
  const [countryCode, setCountryCode] = useState('+52');
  const [phone, setPhone] = useState('');

  // Sale details
  const [saleDate, setSaleDate] = useState(today);
  const [items, setItems] = useState<DraftItem[]>([
    { id: generateId('item'), name: '', quantity: '1', unitPrice: '' },
  ]);
  const [initialPaymentStr, setInitialPaymentStr] = useState('0');
  const [frequency, setFrequency] = useState<PaymentFrequency>('semanal');
  const [customNextDate, setCustomNextDate] = useState(() => calculateNextDate(today, 'semanal'));
  const [error, setError] = useState<string | null>(null);

  const existingClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId),
    [clients, selectedClientId]
  );

  // Sync frequency & next date when switching to an existing client
  useEffect(() => {
    if (mode === 'existing' && existingClient) {
      setFrequency(existingClient.frequency);
      const summary = getClientSummary(existingClient);
      if (summary.isSettled) {
        setCustomNextDate(calculateNextDate(saleDate, existingClient.frequency));
      } else {
        setCustomNextDate(existingClient.nextPaymentDate);
      }
    }
  }, [mode, existingClient, saleDate]);

  // Auto-calculate next payment date when frequency or saleDate changes (unless personalizada)
  useEffect(() => {
    if (frequency !== 'personalizada') {
      setCustomNextDate(calculateNextDate(saleDate, frequency));
    }
  }, [frequency, saleDate]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (!q) return sorted;
    return sorted.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
  }, [clients, clientSearch]);

  const totalPurchase = useMemo(() => {
    return items.reduce((sum, item) => {
      const q = parseFloat(item.quantity) || 0;
      const p = parseFloat(item.unitPrice) || 0;
      return sum + q * p;
    }, 0);
  }, [items]);

  const initialPayment = Math.max(0, parseFloat(initialPaymentStr) || 0);
  const previousBalance =
    mode === 'existing' && existingClient ? getClientSummary(existingClient).balance : 0;
  const remainingFromThisSale = Math.max(
    0,
    Math.round((totalPurchase - initialPayment) * 100) / 100
  );
  const totalNewBalance = Math.max(
    0,
    Math.round((previousBalance + totalPurchase - initialPayment) * 100) / 100
  );

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      { id: generateId('item'), name: '', quantity: '1', unitPrice: '' },
    ]);
  };

  const removeItemRow = (id: string) => {
    if (items.length <= 1) return;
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
    setError(null);

    if (mode === 'new') {
      if (!name.trim()) {
        setError('Ingresa el nombre completo del cliente.');
        return;
      }
      const phoneCheck = validatePhone(countryCode, phone);
      if (!phoneCheck.valid) {
        setError(phoneCheck.error || 'Verifica el número de teléfono para WhatsApp.');
        return;
      }
    } else if (!existingClient) {
      setError('Selecciona un cliente existente de la lista.');
      return;
    }

    const cleanedItems: SaleItem[] = [];
    for (const item of items) {
      const itemName = item.name.trim();
      const qty = parseFloat(item.quantity);
      const price = parseFloat(item.unitPrice);
      if (!itemName) {
        setError('Ingresa el nombre de todos los productos de la venta.');
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        setError(`La cantidad de "${itemName}" debe ser mayor a 0.`);
        return;
      }
      if (!Number.isFinite(price) || price <= 0) {
        setError(`El precio unitario de "${itemName}" debe ser mayor a $0.00.`);
        return;
      }
      cleanedItems.push({
        id: item.id,
        name: itemName,
        quantity: qty,
        unitPrice: Math.round(price * 100) / 100,
      });
    }

    const maxAllowedPayment = previousBalance + totalPurchase;
    if (initialPayment > maxAllowedPayment + 0.01) {
      setError(
        `El abono inicial no puede ser mayor al total adeudado (${formatCurrency(maxAllowedPayment)}).`
      );
      return;
    }

    if (!customNextDate) {
      setError('Selecciona la próxima fecha de pago.');
      return;
    }

    const cleanCountry = countryCode.startsWith('+')
      ? `+${sanitizeDigits(countryCode) || '52'}`
      : `+${sanitizeDigits(countryCode) || '52'}`;

    onCreateSale({
      mode,
      existingClientId: mode === 'existing' ? selectedClientId : undefined,
      name: name.trim(),
      countryCode: cleanCountry,
      phone: sanitizeDigits(phone),
      items: cleanedItems,
      total: Math.round(totalPurchase * 100) / 100,
      initialPayment: Math.round(initialPayment * 100) / 100,
      saleDate,
      frequency,
      nextPaymentDate: customNextDate,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-display">
            Registrar Nueva Venta
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Crea una cuenta nueva o suma productos a un cliente existente
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Main Form Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Client Section */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 font-display">1. Datos del Cliente</h3>

              {clients.length > 0 && (
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('new');
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      mode === 'new' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Cliente nuevo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('existing');
                      if (!selectedClientId && clients[0]) {
                        setSelectedClientId(clients[0].id);
                      }
                      setError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      mode === 'existing' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Existente ({clients.length})</span>
                  </button>
                </div>
              )}
            </div>

            {mode === 'new' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="client-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nombre completo del cliente
                  </label>
                  <input
                    id="client-name"
                    type="text"
                    placeholder="Ej. Ana Laura Mendoza"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError(null);
                    }}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label htmlFor="client-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Teléfono para WhatsApp (10 dígitos)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      aria-label="Código de país"
                      className="w-20 min-h-[48px] px-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                    <input
                      id="client-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="5512345678"
                      value={phone}
                      onChange={(e) => {
                        setPhone(sanitizeDigits(e.target.value));
                        setError(null);
                      }}
                      className="flex-1 min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    placeholder="Filtrar cliente existente..."
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {filteredClients.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 text-center">No hay coincidencias.</p>
                  ) : (
                    filteredClients.map((c) => {
                      const s = getClientSummary(c);
                      const isSelected = c.id === selectedClientId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedClientId(c.id)}
                          className={`w-full text-left px-3.5 py-3 flex items-center justify-between gap-3 transition cursor-pointer ${
                            isSelected ? 'bg-emerald-50/80' : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{c.name}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {formatPhoneDisplay(c.countryCode, c.phone)} · Saldo actual:{' '}
                              <span className="font-semibold text-slate-700">
                                {formatCurrency(s.balance)}
                              </span>
                            </p>
                          </div>
                          {isSelected && (
                            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 2. Products Section */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 font-display">2. Productos de la Venta</h3>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {items.length} {items.length === 1 ? 'artículo' : 'artículos'}
              </span>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const sub =
                  (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        Producto {idx + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItemRow(item.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 py-1 px-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Quitar</span>
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      placeholder="Nombre del producto (ej. Perfume 100ml)"
                      value={item.name}
                      onChange={(e) => updateItem(item.id, 'name', e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />

                    <div className="grid grid-cols-12 gap-2.5 items-end">
                      <div className="col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Cantidad
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, 'quantity', e.target.value)}
                          className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums"
                        />
                      </div>

                      <div className="col-span-4">
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Precio unitario
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={item.unitPrice}
                          onChange={(e) => updateItem(item.id, 'unitPrice', e.target.value)}
                          className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums"
                        />
                      </div>

                      <div className="col-span-4 text-right">
                        <span className="block text-[11px] font-medium text-slate-500 mb-1">
                          Subtotal
                        </span>
                        <span className="inline-flex items-center justify-end min-h-[46px] text-sm sm:text-base font-bold text-slate-900 tabular-nums">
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
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl border border-dashed border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 active:scale-[0.99] transition cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-600" />
                <span>Agregar otro producto</span>
              </button>
            </div>
          </section>

          {/* 3. Payment Plan & Schedule */}
          <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 font-display">3. Abono Inicial y Fechas de Pago</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="initial-payment" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Abono inicial (puede ser $0)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    $
                  </span>
                  <input
                    id="initial-payment"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={initialPaymentStr}
                    onChange={(e) => {
                      setInitialPaymentStr(e.target.value);
                      setError(null);
                    }}
                    className="w-full min-h-[48px] pl-8 pr-3.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sale-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Fecha de venta
                </label>
                <input
                  id="sale-date"
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Frecuencia de pago elegida por el cliente
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'semanal', label: 'Semanal', sub: 'Cada 7 días' },
                    { id: 'quincenal', label: 'Quincenal', sub: 'Cada 15 días' },
                    { id: 'mensual', label: 'Mensual', sub: 'Cada 30 días' },
                    { id: 'personalizada', label: 'Personalizada', sub: 'Elegir fecha' },
                  ] as const
                ).map((opt) => {
                  const active = frequency === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFrequency(opt.id)}
                      className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50/80 text-emerald-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p className="text-[11px] text-slate-500">{opt.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-slate-700">Próxima fecha de pago</p>
                  <p className="text-xs text-slate-500">{formatFullDate(customNextDate)}</p>
                </div>
              </div>
              <input
                type="date"
                aria-label="Próxima fecha de pago"
                value={customNextDate}
                onChange={(e) => {
                  setCustomNextDate(e.target.value);
                  setFrequency('personalizada');
                }}
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 tabular-nums"
              />
            </div>
          </section>
        </div>

        {/* Right Sticky Summary Column */}
        <div className="lg:col-span-4 lg:sticky lg:top-20">
          <section className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold font-display">Resumen de la Venta</h3>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-300">
                <span>Total de esta compra</span>
                <span className="font-semibold text-white tabular-nums">
                  {formatCurrency(totalPurchase)}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-300">
                <span>Abono inicial</span>
                <span className="font-semibold text-emerald-400 tabular-nums">
                  -{formatCurrency(initialPayment)}
                </span>
              </div>

              {mode === 'existing' && previousBalance > 0 && (
                <div className="flex items-center justify-between text-slate-300">
                  <span>Saldo anterior del cliente</span>
                  <span className="font-semibold text-white tabular-nums">
                    {formatCurrency(previousBalance)}
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-700 flex items-baseline justify-between">
                <span className="text-sm font-semibold text-slate-200">
                  {mode === 'existing' && previousBalance > 0 ? 'Saldo total actualizado' : 'Saldo restante'}
                </span>
                <span className="text-2xl font-extrabold text-emerald-400 tabular-nums font-display">
                  {formatCurrency(
                    mode === 'existing' ? totalNewBalance : remainingFromThisSale
                  )}
                </span>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="submit"
                className="w-full min-h-[52px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold active:scale-[0.98] transition cursor-pointer"
              >
                Guardar Venta
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="w-full min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
};
