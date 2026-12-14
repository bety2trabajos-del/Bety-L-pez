import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { ClientAccount } from '../types';
import {
  formatCurrency,
  formatPhoneDisplay,
  formatRelativeDate,
  getClientSummary,
  getFrequencyLabel,
} from '../utils/format';

interface ClientsDirectoryViewProps {
  clients: ClientAccount[];
  onSelectClient: (clientId: string) => void;
  onNewSale: () => void;
}

type DirectoryFilter = 'all' | 'active' | 'overdue' | 'settled';

export const ClientsDirectoryView: React.FC<ClientsDirectoryViewProps> = ({
  clients,
  onSelectClient,
  onNewSale,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DirectoryFilter>('all');

  const enriched = useMemo(() => {
    return clients
      .map((client) => ({
        client,
        summary: getClientSummary(client),
      }))
      .sort((a, b) => a.client.name.localeCompare(b.client.name, 'es'));
  }, [clients]);

  const counts = useMemo(() => {
    let active = 0;
    let overdue = 0;
    let settled = 0;
    enriched.forEach(({ summary }) => {
      if (summary.isSettled) {
        settled += 1;
      } else {
        active += 1;
        if (summary.urgencyStatus === 'overdue') overdue += 1;
      }
    });
    return { all: enriched.length, active, overdue, settled };
  }, [enriched]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return enriched.filter(({ client, summary }) => {
      if (filter === 'active' && summary.isSettled) return false;
      if (filter === 'overdue' && summary.urgencyStatus !== 'overdue') return false;
      if (filter === 'settled' && !summary.isSettled) return false;

      if (!normalizedQuery) return true;
      return (
        client.name.toLowerCase().includes(normalizedQuery) ||
        client.phone.includes(normalizedQuery)
      );
    });
  }, [enriched, filter, query]);

  return (
    <div className="space-y-5">
      {/* Header & CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-display">
            Clientes y Cuentas
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Toca un cliente para ver su estado de cuenta, abonar o sumar productos
          </p>
        </div>

        <button
          type="button"
          onClick={onNewSale}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva venta</span>
        </button>
      </div>

      {/* Search & Segmented Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente por nombre o teléfono..."
            aria-label="Buscar cliente por nombre o teléfono"
            className="w-full min-h-[48px] pl-10 pr-10 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filtrar clientes"
          className="grid grid-cols-4 sm:inline-flex p-1 bg-slate-100 rounded-xl gap-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({counts.all})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'active'}
            onClick={() => setFilter('active')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'active' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Con saldo ({counts.active})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'overdue'}
            onClick={() => setFilter('overdue')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'overdue' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vencidos ({counts.overdue})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'settled'}
            onClick={() => setFilter('settled')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'settled' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pagadas ({counts.settled})
          </button>
        </div>
      </div>

      {/* Directory List / Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900 font-display">
            {query ? 'No encontramos clientes con ese nombre' : 'No hay clientes en esta categoría'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {query
              ? 'Intenta buscar con otro nombre o borra el filtro de búsqueda.'
              : 'Cuando registres una venta aparecerán aquí las cuentas de tus clientes.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map(({ client, summary }) => {
            const statusColor =
              summary.urgencyStatus === 'settled'
                ? 'text-emerald-700'
                : summary.urgencyStatus === 'overdue'
                ? 'text-red-700'
                : summary.urgencyStatus === 'today' || summary.urgencyStatus === 'upcoming'
                ? 'text-amber-700'
                : 'text-emerald-700';

            const statusIcon =
              summary.urgencyStatus === 'settled' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : summary.urgencyStatus === 'overdue' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : summary.urgencyStatus === 'today' ? (
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              ) : summary.urgencyStatus === 'upcoming' ? (
                <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              );

            return (
              <button
                key={client.id}
                type="button"
                onClick={() => onSelectClient(client.id)}
                className="w-full text-left rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 hover:border-slate-300 active:scale-[0.99] transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold min-w-0">
                      {statusIcon}
                      <span className={`${statusColor} truncate`}>{summary.urgencyLabel}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>

                  <h3 className="mt-2 text-base font-bold text-slate-900 truncate font-display">
                    {client.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {formatPhoneDisplay(client.countryCode, client.phone)}
                    {!summary.isSettled && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {getFrequencyLabel(client.frequency)}
                      </>
                    )}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-3">
                  <div className="text-xs text-slate-500 space-y-0.5 tabular-nums">
                    <p>Compras: <span className="font-medium text-slate-700">{formatCurrency(summary.totalSales)}</span></p>
                    <p>Abonado: <span className="font-medium text-slate-700">{formatCurrency(summary.totalPayments)}</span></p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-500">
                      {summary.isSettled ? 'Saldo' : `Pago: ${formatRelativeDate(client.nextPaymentDate)}`}
                    </p>
                    <p
                      className={`text-lg font-bold tabular-nums font-display ${
                        summary.isSettled ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {formatCurrency(summary.balance)}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
