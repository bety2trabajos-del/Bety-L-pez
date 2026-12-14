import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit3,
  FileText,
  PackagePlus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { ClientAccount, PaymentFrequency, Transaction } from '../types';
import {
  buildWhatsAppReminderUrl,
  buildWhatsAppStatementUrl,
  formatCurrency,
  formatPhoneDisplay,
  formatRelativeDate,
  formatShortDate,
  getClientSummary,
  getFrequencyLabel,
  sanitizeDigits,
  validatePhone,
} from '../utils/format';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ClientDetailViewProps {
  client: ClientAccount;
  whatsappTemplate: string;
  onBack: () => void;
  onOpenPaymentModal: () => void;
  onOpenAddProductsModal: () => void;
  onUpdateClientInfo: (updates: {
    name: string;
    countryCode: string;
    phone: string;
    frequency: PaymentFrequency;
    nextPaymentDate: string;
  }) => void;
  onDeleteTransaction: (txId: string) => void;
  onDeleteClient: () => void;
}

type HistoryFilter = 'all' | 'sale' | 'payment';

export const ClientDetailView: React.FC<ClientDetailViewProps> = ({
  client,
  whatsappTemplate,
  onBack,
  onOpenPaymentModal,
  onOpenAddProductsModal,
  onUpdateClientInfo,
  onDeleteTransaction,
  onDeleteClient,
}) => {
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDeleteClient, setConfirmDeleteClient] = useState(false);
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<string | null>(null);

  // Edit form state
  const [editName, setEditName] = useState(client.name);
  const [editCountryCode, setEditCountryCode] = useState(client.countryCode);
  const [editPhone, setEditPhone] = useState(client.phone);
  const [editFrequency, setEditFrequency] = useState<PaymentFrequency>(client.frequency);
  const [editNextDate, setEditNextDate] = useState(client.nextPaymentDate);
  const [editError, setEditError] = useState<string | null>(null);

  const summary = useMemo(() => getClientSummary(client), [client]);

  const sortedTransactions = useMemo<Transaction[]>(() => {
    return [...client.transactions]
      .filter((tx) => (historyFilter === 'all' ? true : tx.type === historyFilter))
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [client.transactions, historyFilter]);

  const startEditing = () => {
    setEditName(client.name);
    setEditCountryCode(client.countryCode);
    setEditPhone(client.phone);
    setEditFrequency(client.frequency);
    setEditNextDate(client.nextPaymentDate);
    setEditError(null);
    setIsEditing(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setEditError('El nombre del cliente es obligatorio.');
      return;
    }
    const phoneCheck = validatePhone(editCountryCode, editPhone);
    if (!phoneCheck.valid) {
      setEditError(phoneCheck.error || 'Teléfono inválido.');
      return;
    }
    onUpdateClientInfo({
      name: editName.trim(),
      countryCode: editCountryCode.startsWith('+')
        ? editCountryCode
        : `+${sanitizeDigits(editCountryCode) || '52'}`,
      phone: sanitizeDigits(editPhone),
      frequency: editFrequency,
      nextPaymentDate: editNextDate,
    });
    setIsEditing(false);
  };

  const statusMeta =
    summary.urgencyStatus === 'settled'
      ? {
          color: 'text-emerald-700',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
        }
      : summary.urgencyStatus === 'overdue'
      ? {
          color: 'text-red-700',
          icon: <AlertCircle className="w-4 h-4 text-red-600" />,
        }
      : summary.urgencyStatus === 'today'
      ? {
          color: 'text-amber-700',
          icon: <Clock className="w-4 h-4 text-amber-600" />,
        }
      : summary.urgencyStatus === 'upcoming'
      ? {
          color: 'text-amber-700',
          icon: <CalendarClock className="w-4 h-4 text-amber-600" />,
        }
      : {
          color: 'text-emerald-700',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
        };

  const reminderUrl = buildWhatsAppReminderUrl(client, whatsappTemplate);
  const statementUrl = buildWhatsAppStatementUrl(client);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 -ml-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 active:scale-[0.98] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-slate-500" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteClient(true)}
            aria-label="Eliminar cliente"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white text-red-600 hover:bg-red-50 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Delete Client Confirmation */}
      {confirmDeleteClient && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm font-medium text-red-900">
            ¿Seguro que quieres eliminar la cuenta de <strong>{client.name}</strong> y todo su historial?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDeleteClient(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onDeleteClient}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
            >
              Sí, eliminar
            </button>
          </div>
        </div>
      )}

      {/* Edit Client Inline Form */}
      {isEditing && (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 font-display">Editar datos del cliente</h3>
          </div>

          {editError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {editError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre completo</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Teléfono WhatsApp</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editCountryCode}
                  onChange={(e) => setEditCountryCode(e.target.value)}
                  className="w-20 min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm text-slate-900 text-center tabular-nums"
                  aria-label="Código de país"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(sanitizeDigits(e.target.value))}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
                  aria-label="Número de teléfono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Frecuencia de pago</label>
              <select
                value={editFrequency}
                onChange={(e) => setEditFrequency(e.target.value as PaymentFrequency)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900"
              >
                <option value="semanal">Semanal (cada 7 días)</option>
                <option value="quincenal">Quincenal (cada 15 días)</option>
                <option value="mensual">Mensual (cada 30 días)</option>
                <option value="personalizada">Fecha personalizada</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Próxima fecha de cobro</label>
              <input
                type="date"
                value={editNextDate}
                onChange={(e) => setEditNextDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm text-slate-900 tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
            >
              Guardar cambios
            </button>
          </div>
        </form>
      )}

      {/* Main Layout: 2 Columns on Desktop, Stacked on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Financial Summary & Actions */}
        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              {statusMeta.icon}
              <span className={statusMeta.color}>{summary.urgencyLabel}</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-slate-600 font-medium">{getFrequencyLabel(client.frequency)}</span>
            </div>

            <h2 className="mt-2 text-2xl font-extrabold text-slate-900 font-display">
              {client.name}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 tabular-nums">
              {formatPhoneDisplay(client.countryCode, client.phone)}
              {!summary.isSettled && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  Próx. cobro: {formatRelativeDate(client.nextPaymentDate)}
                </>
              )}
            </p>

            {/* Big Featured Balance */}
            <div className="mt-5 pt-5 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500">Saldo restante por pagar</p>
              <p
                className={`mt-1 text-3xl sm:text-4xl font-extrabold tabular-nums font-display ${
                  summary.isSettled ? 'text-emerald-700' : 'text-slate-900'
                }`}
              >
                {formatCurrency(summary.balance)}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">Total acumulado compras</p>
                  <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                    {formatCurrency(summary.totalSales)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total abonado</p>
                  <p className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                    {formatCurrency(summary.totalPayments)}
                  </p>
                </div>
              </div>
            </div>

            {/* Primary Account Actions */}
            <div className="mt-5 space-y-2.5">
              {!summary.isSettled && (
                <button
                  type="button"
                  onClick={onOpenPaymentModal}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
                >
                  <DollarSign className="w-5 h-5" />
                  <span>Registrar Abono</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenAddProductsModal}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
              >
                <PackagePlus className="w-5 h-5" />
                <span>Agregar más productos a esta cuenta</span>
              </button>
            </div>

            {/* WhatsApp Actions */}
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
              {!summary.isSettled && (
                <a
                  href={reminderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold active:scale-[0.98] transition"
                >
                  <WhatsAppIcon className="w-5 h-5 shrink-0" />
                  <span>Enviar Recordatorio por WhatsApp</span>
                </a>
              )}

              <a
                href={statementUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold active:scale-[0.98] transition"
              >
                <FileText className="w-4 h-4 text-[#16A34A] shrink-0" />
                <span>Enviar Estado de Cuenta completo</span>
              </a>
            </div>
          </section>
        </div>

        {/* Right Column: Chronological History */}
        <div className="lg:col-span-7">
          <section className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 font-display">
                  Historial detallado
                </h3>
                <p className="text-xs text-slate-500">
                  Compras realizadas y abonos registrados en orden cronológico
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Filtrar movimientos"
                className="grid grid-cols-3 sm:inline-flex p-1 bg-slate-100 rounded-xl gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyFilter === 'all'}
                  onClick={() => setHistoryFilter('all')}
                  className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    historyFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyFilter === 'sale'}
                  onClick={() => setHistoryFilter('sale')}
                  className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    historyFilter === 'sale' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Compras
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyFilter === 'payment'}
                  onClick={() => setHistoryFilter('payment')}
                  className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    historyFilter === 'payment' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Abonos
                </button>
              </div>
            </div>

            {sortedTransactions.length === 0 ? (
              <p className="mt-6 text-sm text-slate-500 text-center py-6">
                No hay movimientos registrados en esta categoría.
              </p>
            ) : (
              <div className="mt-5 divide-y divide-slate-100">
                {sortedTransactions.map((tx) => {
                  const isConfirming = confirmDeleteTxId === tx.id;

                  if (tx.type === 'sale') {
                    return (
                      <div key={tx.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                              <ShoppingBag className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900">
                                Compra de productos
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {formatShortDate(tx.date)}
                              </p>
                              <ul className="mt-2 space-y-1 text-xs sm:text-sm text-slate-700">
                                {tx.items.map((item) => (
                                  <li key={item.id} className="flex items-baseline justify-between gap-4">
                                    <span>
                                      <strong className="font-semibold text-slate-900">{item.quantity}x</strong>{' '}
                                      {item.name}{' '}
                                      <span className="text-slate-400 tabular-nums">
                                        ({formatCurrency(item.unitPrice)} c/u)
                                      </span>
                                    </span>
                                    <span className="font-medium text-slate-700 tabular-nums shrink-0">
                                      {formatCurrency(item.quantity * item.unitPrice)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="text-right shrink-0 flex flex-col items-end">
                            <span className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
                              +{formatCurrency(tx.total)}
                            </span>
                            {!isConfirming && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTxId(tx.id)}
                                className="mt-1 text-[11px] font-medium text-slate-400 hover:text-red-600 cursor-pointer py-1"
                              >
                                Eliminar
                              </button>
                            )}
                          </div>
                        </div>

                        {isConfirming && (
                          <div className="mt-2 flex items-center justify-end gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                            <span className="text-xs text-red-800 mr-auto">¿Eliminar esta compra?</span>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTxId(null)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              No
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTransaction(tx.id);
                                setConfirmDeleteTxId(null);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              Sí, borrar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={tx.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                            <DollarSign className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">Abono recibido</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {formatShortDate(tx.date)}
                              {tx.note && (
                                <>
                                  <span className="mx-1.5" aria-hidden="true">·</span>
                                  <span className="text-slate-600">{tx.note}</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex flex-col items-end">
                          <span className="text-sm sm:text-base font-bold text-emerald-700 tabular-nums">
                            -{formatCurrency(tx.amount)}
                          </span>
                          {!isConfirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteTxId(tx.id)}
                              className="mt-1 text-[11px] font-medium text-slate-400 hover:text-red-600 cursor-pointer py-1"
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      </div>

                      {isConfirming && (
                        <div className="mt-2 flex items-center justify-end gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                          <span className="text-xs text-red-800 mr-auto">¿Eliminar este abono?</span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTxId(null)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            No
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTransaction(tx.id);
                              setConfirmDeleteTxId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Sí, borrar
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
