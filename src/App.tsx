import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  DatabaseBackup,
  PlusCircle,
  Users,
} from 'lucide-react';
import { AddProductsModal } from './components/AddProductsModal';
import { BackupAndSettingsModal } from './components/BackupAndSettingsModal';
import { ClientDetailView } from './components/ClientDetailView';
import { ClientsDirectoryView } from './components/ClientsDirectoryView';
import { CollectionsView } from './components/CollectionsView';
import { NewSaleView } from './components/NewSaleView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PaymentModal } from './components/PaymentModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AppData, ClientAccount, MainTab, PaymentFrequency, SaleItem, Transaction } from './types';
import { generateId, getClientSummary } from './utils/format';
import { loadAppData, saveAppData } from './utils/storage';

export default function App() {
  const [appData, setAppData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<MainTab>('collections');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  // Modals
  const [paymentClientId, setPaymentClientId] = useState<string | null>(null);
  const [addProductsClientId, setAddProductsClientId] = useState<string | null>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);

  // Feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveAppData(appData);
  }, [appData]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const selectedClient = useMemo(
    () => appData.clients.find((c) => c.id === selectedClientId) || null,
    [appData.clients, selectedClientId]
  );

  const paymentClient = useMemo(
    () => appData.clients.find((c) => c.id === paymentClientId) || null,
    [appData.clients, paymentClientId]
  );

  const addProductsClient = useMemo(
    () => appData.clients.find((c) => c.id === addProductsClientId) || null,
    [appData.clients, addProductsClientId]
  );

  const urgentCount = useMemo(() => {
    return appData.clients.filter((c) => {
      const s = getClientSummary(c);
      return !s.isSettled && (s.urgencyStatus === 'overdue' || s.urgencyStatus === 'today');
    }).length;
  }, [appData.clients]);

  const handleOpenClient = (clientId: string) => {
    setSelectedClientId(clientId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchTab = (tab: MainTab) => {
    setSelectedClientId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateSale = (payload: {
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
  }) => {
    const nowISO = new Date().toISOString();
    const saleTx: Transaction = {
      id: generateId('tx'),
      type: 'sale',
      date: payload.saleDate,
      items: payload.items,
      total: payload.total,
      createdAt: nowISO,
    };

    const newTxs: Transaction[] = [saleTx];
    if (payload.initialPayment > 0) {
      newTxs.push({
        id: generateId('tx'),
        type: 'payment',
        date: payload.saleDate,
        amount: payload.initialPayment,
        note: 'Abono inicial',
        createdAt: nowISO,
      });
    }

    if (payload.mode === 'existing' && payload.existingClientId) {
      setAppData((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => {
          if (c.id !== payload.existingClientId) return c;
          return {
            ...c,
            frequency: payload.frequency,
            nextPaymentDate: payload.nextPaymentDate,
            updatedAt: nowISO,
            transactions: [...c.transactions, ...newTxs],
          };
        }),
      }));
      setSelectedClientId(payload.existingClientId);
      setActiveTab('clients');
      showToast('Venta sumada a la cuenta del cliente.');
    } else {
      const newClientId = generateId('cli');
      const newClient: ClientAccount = {
        id: newClientId,
        name: payload.name,
        countryCode: payload.countryCode,
        phone: payload.phone,
        frequency: payload.frequency,
        nextPaymentDate: payload.nextPaymentDate,
        transactions: newTxs,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      setAppData((prev) => ({
        ...prev,
        clients: [newClient, ...prev.clients],
      }));
      setSelectedClientId(newClientId);
      setActiveTab('clients');
      showToast(`Cuenta de ${payload.name} registrada.`);
    }
  };

  const handleConfirmPayment = (payload: {
    amount: number;
    date: string;
    note: string;
    nextPaymentDate: string;
    frequency: PaymentFrequency;
  }) => {
    if (!paymentClientId) return;
    const nowISO = new Date().toISOString();
    const paymentTx: Transaction = {
      id: generateId('tx'),
      type: 'payment',
      date: payload.date,
      amount: payload.amount,
      note: payload.note || undefined,
      createdAt: nowISO,
    };

    setAppData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => {
        if (c.id !== paymentClientId) return c;
        return {
          ...c,
          frequency: payload.frequency,
          nextPaymentDate: payload.nextPaymentDate,
          updatedAt: nowISO,
          transactions: [...c.transactions, paymentTx],
        };
      }),
    }));

    setPaymentClientId(null);
    showToast('Abono registrado correctamente.');
  };

  const handleConfirmAddProducts = (payload: {
    items: SaleItem[];
    total: number;
    date: string;
    initialPayment: number;
    nextPaymentDate: string;
  }) => {
    if (!addProductsClientId) return;
    const nowISO = new Date().toISOString();
    const newTxs: Transaction[] = [
      {
        id: generateId('tx'),
        type: 'sale',
        date: payload.date,
        items: payload.items,
        total: payload.total,
        createdAt: nowISO,
      },
    ];
    if (payload.initialPayment > 0) {
      newTxs.push({
        id: generateId('tx'),
        type: 'payment',
        date: payload.date,
        amount: payload.initialPayment,
        note: 'Abono inicial',
        createdAt: nowISO,
      });
    }

    setAppData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => {
        if (c.id !== addProductsClientId) return c;
        return {
          ...c,
          nextPaymentDate: payload.nextPaymentDate,
          updatedAt: nowISO,
          transactions: [...c.transactions, ...newTxs],
        };
      }),
    }));

    setAddProductsClientId(null);
    showToast('Productos agregados a la cuenta.');
  };

  const handleUpdateClientInfo = (
    clientId: string,
    updates: {
      name: string;
      countryCode: string;
      phone: string;
      frequency: PaymentFrequency;
      nextPaymentDate: string;
    }
  ) => {
    const nowISO = new Date().toISOString();
    setAppData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              ...updates,
              updatedAt: nowISO,
            }
          : c
      ),
    }));
    showToast('Datos del cliente actualizados.');
  };

  const handleDeleteTransaction = (clientId: string, txId: string) => {
    const nowISO = new Date().toISOString();
    setAppData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              updatedAt: nowISO,
              transactions: c.transactions.filter((tx) => tx.id !== txId),
            }
          : c
      ),
    }));
    showToast('Movimiento eliminado.');
  };

  const handleDeleteClient = (clientId: string) => {
    setAppData((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
    }));
    setSelectedClientId(null);
    showToast('Cliente eliminado.');
  };

  const handleClearDemoClients = () => {
    setAppData((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => !c.isDemo),
    }));
    if (selectedClient?.isDemo) {
      setSelectedClientId(null);
    }
    showToast('Clientes de prueba eliminados.');
  };

  const handleResetAllData = () => {
    setAppData((prev) => ({
      ...prev,
      clients: [],
    }));
    setSelectedClientId(null);
    showToast('Se han borrado todos los datos.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <OfflineIndicator />

      {/* Top Navigation Bar (Compact 48px mobile, 3-zone desktop) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSwitchTab('collections')}
            className="text-base md:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            Ventas y Abonos
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold" aria-label="Navegación principal">
            <button
              type="button"
              onClick={() => handleSwitchTab('collections')}
              className={`py-2 whitespace-nowrap shrink-0 transition border-b-2 cursor-pointer ${
                activeTab === 'collections' && !selectedClient
                  ? 'border-emerald-600 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Cobros de Hoy{urgentCount > 0 ? ` (${urgentCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('clients')}
              className={`py-2 whitespace-nowrap shrink-0 transition border-b-2 cursor-pointer ${
                activeTab === 'clients' || selectedClient
                  ? 'border-emerald-600 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Clientes y Cuentas
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTab('new-sale')}
              className={`py-2 whitespace-nowrap shrink-0 transition border-b-2 cursor-pointer ${
                activeTab === 'new-sale' && !selectedClient
                  ? 'border-emerald-600 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Nueva Venta
            </button>
          </nav>

          {/* Zone 3: Backup & PWA Install Action */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <DatabaseBackup className="w-4 h-4 text-emerald-600" />
              <span>Respaldo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {selectedClient ? (
          <ClientDetailView
            client={selectedClient}
            whatsappTemplate={appData.whatsappTemplate}
            onBack={() => setSelectedClientId(null)}
            onOpenPaymentModal={() => setPaymentClientId(selectedClient.id)}
            onOpenAddProductsModal={() => setAddProductsClientId(selectedClient.id)}
            onUpdateClientInfo={(updates) =>
              handleUpdateClientInfo(selectedClient.id, updates)
            }
            onDeleteTransaction={(txId) =>
              handleDeleteTransaction(selectedClient.id, txId)
            }
            onDeleteClient={() => handleDeleteClient(selectedClient.id)}
          />
        ) : activeTab === 'collections' ? (
          <CollectionsView
            clients={appData.clients}
            whatsappTemplate={appData.whatsappTemplate}
            onSelectClient={handleOpenClient}
            onQuickPayment={(clientId) => setPaymentClientId(clientId)}
            onNewSale={() => handleSwitchTab('new-sale')}
            onClearDemoClients={handleClearDemoClients}
          />
        ) : activeTab === 'clients' ? (
          <ClientsDirectoryView
            clients={appData.clients}
            onSelectClient={handleOpenClient}
            onNewSale={() => handleSwitchTab('new-sale')}
          />
        ) : (
          <NewSaleView
            clients={appData.clients}
            onCreateSale={handleCreateSale}
            onCancel={() => handleSwitchTab('collections')}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (Mobile-First Android Thumb Zone) */}
      <nav
        aria-label="Menú inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-3 h-[60px]">
          <button
            type="button"
            onClick={() => handleSwitchTab('collections')}
            className={`flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
              activeTab === 'collections' && !selectedClient
                ? 'text-emerald-700 font-bold'
                : 'text-slate-500 font-medium hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <BellRing className="w-[22px] h-[22px]" />
              {urgentCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {urgentCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-tight">Cobros</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab('clients')}
            className={`flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
              activeTab === 'clients' || selectedClient
                ? 'text-emerald-700 font-bold'
                : 'text-slate-500 font-medium hover:text-slate-800'
            }`}
          >
            <Users className="w-[22px] h-[22px]" />
            <span className="text-[11px] leading-tight">Clientes</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab('new-sale')}
            className={`flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
              activeTab === 'new-sale' && !selectedClient
                ? 'text-emerald-700 font-bold'
                : 'text-slate-500 font-medium hover:text-slate-800'
            }`}
          >
            <PlusCircle className="w-[22px] h-[22px]" />
            <span className="text-[11px] leading-tight">Nueva Venta</span>
          </button>
        </div>
      </nav>

      {/* Modals / Bottom Sheets */}
      {paymentClient && (
        <PaymentModal
          client={paymentClient}
          onClose={() => setPaymentClientId(null)}
          onConfirmPayment={handleConfirmPayment}
        />
      )}

      {addProductsClient && (
        <AddProductsModal
          client={addProductsClient}
          onClose={() => setAddProductsClientId(null)}
          onConfirmAddProducts={handleConfirmAddProducts}
        />
      )}

      {showBackupModal && (
        <BackupAndSettingsModal
          data={appData}
          onClose={() => setShowBackupModal(false)}
          onUpdateTemplate={(tpl) => {
            setAppData((prev) => ({ ...prev, whatsappTemplate: tpl }));
          }}
          onRestoreData={(restored) => {
            setAppData(restored);
            setSelectedClientId(null);
            showToast(`Respaldo restaurado (${restored.clients.length} clientes).`);
          }}
          onClearDemoClients={handleClearDemoClients}
          onResetAllData={handleResetAllData}
        />
      )}

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
