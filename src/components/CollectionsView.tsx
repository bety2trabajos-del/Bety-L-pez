import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  Plus,
  Trash2,
} from 'lucide-react';
import { ClientAccount, ClientSummary } from '../types';
import {
  buildWhatsAppReminderUrl,
  formatCurrency,
  formatPhoneDisplay,
  formatRelativeDate,
  getClientSummary,
  getFrequencyLabel,
} from '../utils/format';
import { WhatsAppIcon } from './WhatsAppIcon';

interface CollectionsViewProps {
  clients: ClientAccount[];
  whatsappTemplate: string;
  onSelectClient: (clientId: string) => void;
  onQuickPayment: (clientId: string) => void;
  onNewSale: () => void;
  onClearDemoClients: () => void;
}

type CollectionFilter = 'urgent' | 'upcoming' | 'all-active';

interface EnrichedClient {
  client: ClientAccount;
  summary: ClientSummary;
}

export const CollectionsView: React.FC<CollectionsViewProps> = ({
  clients,
  whatsappTemplate,
  onSelectClient,
  onQuickPayment,
  onNewSale,
  onClearDemoClients,
}) => {
  const [filter, setFilter] = useState<CollectionFilter>('urgent');

  const hasDemoClients = useMemo(() => clients.some((c) => c.isDemo), [clients]);

  const enriched = useMemo<EnrichedClient[]>(() => {
    return clients
      .map((client) => ({ client, summary: getClientSummary(client) }))
      .filter((item) => !item.summary.isSettled)
      .sort((a, b) => {
        // Order by urgency: lowest daysDiff first (most overdue -> today -> upcoming -> future)
        if (a.summary.daysDiff !== b.summary.daysDiff) {
          return a.summary.daysDiff - b.summary.daysDiff;
        }
        return b.summary.balance - a.summary.balance;
      });
  }, [clients]);

  const stats = useMemo(() => {
    let dueTodayOrOverdueCount = 0;
    let dueTodayOrOverdueTotal = 0;
    let upcomingCount = 0;
    let upcomingTotal = 0;
    let totalPortfolio = 0;

    enriched.forEach(({ summary }) => {
      totalPortfolio += summary.balance;
      if (summary.urgencyStatus === 'overdue' || summary.urgencyStatus === 'today') {
        dueTodayOrOverdueCount += 1;
        dueTodayOrOverdueTotal += summary.balance;
      } else if (summary.urgencyStatus === 'upcoming') {
        upcomingCount += 1;
        upcomingTotal += summary.balance;
      }
    });

    return {
      dueTodayOrOverdueCount,
      dueTodayOrOverdueTotal,
      upcomingCount,
      upcomingTotal,
      totalPortfolio,
      activeCount: enriched.length,
    };
  }, [enriched]);

  const visibleItems = useMemo(() => {
    if (filter === 'urgent') {
      // Overdue + Today + Next 3 days (default main view per user brief: hoy, vencidos y próximos 3 días)
      return enriched.filter(
        ({ summary }) =>
          summary.urgencyStatus === 'overdue' ||
          summary.urgencyStatus === 'today' ||
          summary.urgencyStatus === 'upcoming'
      );
    }
    if (filter === 'upcoming') {
      return enriched.filter(({ summary }) => summary.urgencyStatus === 'upcoming');
    }
    return enriched;
  }, [enriched, filter]);

  return (
    <div className="space-y-6">
      {/* Top KPI Summary */}
      <section aria-label="Resumen de cobranza" className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Vencidos y de hoy</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums font-display">
            {formatCurrency(stats.dueTodayOrOverdueTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.dueTodayOrOverdueCount}{' '}
            {stats.dueTodayOrOverdueCount === 1 ? 'cuenta por cobrar' : 'cuentas por cobrar'}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Próximos 3 días</p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums font-display">
            {formatCurrency(stats.upcomingTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {stats.upcomingCount}{' '}
            {stats.upcomingCount === 1 ? 'cobro cercano' : 'cobros cercanos'}
          </p>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex items-center justify-between lg:block">
          <div>
            <p className="text-xs font-medium text-slate-500">Saldo total por cobrar</p>
            <p className="mt-1.5 text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums font-display">
              {formatCurrency(stats.totalPortfolio)}
            </p>
          </div>
          <p className="lg:mt-1 text-xs text-slate-500 tabular-nums">
            {stats.activeCount} {stats.activeCount === 1 ? 'cliente activo' : 'clientes activos'}
          </p>
        </div>
      </section>

      {/* Demo Data Banner */}
      {hasDemoClients && (
        <div className="rounded-2xl bg-slate-100/90 border border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-700">
            Se cargaron <strong>2 clientes de prueba</strong> para que pruebes los cobros, abonos y mensajes de WhatsApp.
          </p>
          <button
            type="button"
            onClick={onClearDemoClients}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Borrar clientes de prueba</span>
          </button>
        </div>
      )}

      {/* Filter Bar & Section Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-display">
            Cobros de Hoy y Próximos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Ordenados por prioridad de cobro
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filtrar cobros"
          className="grid grid-cols-3 sm:inline-flex p-1 bg-slate-100 rounded-xl gap-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'urgent'}
            onClick={() => setFilter('urgent')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'urgent'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hoy / Urgentes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'upcoming'}
            onClick={() => setFilter('upcoming')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'upcoming'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Próximos 3d
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all-active'}
            onClick={() => setFilter('all-active')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
              filter === 'all-active'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({enriched.length})
          </button>
        </div>
      </div>

      {/* Collection Cards */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900 font-display">
            {filter === 'urgent'
              ? 'No tienes cobros vencidos ni programados para hoy o los próximos 3 días'
              : filter === 'upcoming'
              ? 'No hay cobros programados en los próximos 3 días'
              : 'Todas las cuentas están al día'}
          </h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            {enriched.length > 0 && filter !== 'all-active'
              ? 'Puedes revisar todas las cuentas activas o registrar una nueva venta.'
              : 'Registra una nueva venta para empezar a dar seguimiento a tus clientes y abonos.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {enriched.length > 0 && filter !== 'all-active' && (
              <button
                type="button"
                onClick={() => setFilter('all-active')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Ver todas las cuentas ({enriched.length})
              </button>
            )}
            <button
              type="button"
              onClick={onNewSale}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar nueva venta</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleItems.map(({ client, summary }) => {
            const statusTone =
              summary.urgencyStatus === 'overdue'
                ? {
                    text: 'text-red-700',
                    icon: <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />,
                    surface: 'bg-red-50/70 border-red-200/80',
                  }
                : summary.urgencyStatus === 'today'
                ? {
                    text: 'text-amber-800',
                    icon: <Clock className="w-4 h-4 text-amber-600 shrink-0" />,
                    surface: 'bg-amber-50/70 border-amber-200/80',
                  }
                : summary.urgencyStatus === 'upcoming'
                ? {
                    text: 'text-amber-700',
                    icon: <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />,
                    surface: 'bg-white border-slate-200',
                  }
                : {
                    text: 'text-emerald-700',
                    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
                    surface: 'bg-white border-slate-200',
                  };

            const whatsappUrl = buildWhatsAppReminderUrl(client, whatsappTemplate);

            return (
              <article
                key={client.id}
                className={`rounded-2xl border p-4 sm:p-5 transition hover:border-slate-300 ${statusTone.surface}`}
              >
                {/* Clickable Header Row -> Opens Client Detail */}
                <button
                  type="button"
                  onClick={() => onSelectClient(client.id)}
                  className="w-full text-left group cursor-pointer"
                >
                  {/* Unboxed Status Metadata Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold min-w-0">
                      {statusTone.icon}
                      <span className={`${statusTone.text} truncate`}>
                        {summary.urgencyLabel}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-slate-600 font-medium whitespace-nowrap">
                        {getFrequencyLabel(client.frequency)}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 group-hover:text-slate-800 shrink-0">
                      <span>Ver cuenta</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Main Identity & Balance */}
                  <div className="mt-2.5 flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate font-display">
                        {client.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {formatPhoneDisplay(client.countryCode, client.phone)}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        Pago: {formatRelativeDate(client.nextPaymentDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-medium text-slate-500">Saldo pendiente</p>
                      <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums font-display">
                        {formatCurrency(summary.balance)}
                      </p>
                    </div>
                  </div>
                </button>

                {/* Primary Actions */}
                <div className="mt-4 pt-3.5 border-t border-slate-200/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold active:scale-[0.98] transition text-center"
                  >
                    <WhatsAppIcon className="w-5 h-5 shrink-0" />
                    <span>Enviar Recordatorio por WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => onQuickPayment(client.id)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <DollarSign className="w-4 h-4 text-emerald-600" />
                    <span>Abonar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
