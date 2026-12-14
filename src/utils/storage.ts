import { AppData, ClientAccount } from '../types';
import { addDaysISO, getClientSummary, getFrequencyLabel, getTodayISO } from './format';

export const STORAGE_KEY = 'control_ventas_abonos_v1';

export const DEFAULT_WHATSAPP_TEMPLATE =
  'Hola [Nombre del Cliente], espero que tengas un excelente día. Te escribo de manera muy amable para recordarte tu abono [Frecuencia] programado para el día [Fecha de pago]. Al día de hoy tu saldo pendiente es de $[Saldo Restante]. ¡Muchas gracias por tu preferencia y confianza!';

export function createDemoClients(): ClientAccount[] {
  const today = getTodayISO();
  const yesterday = addDaysISO(today, -1);
  const eightDaysAgo = addDaysISO(today, -8);
  const fifteenDaysAgo = addDaysISO(today, -15);
  const sevenDaysAgo = addDaysISO(today, -7);

  return [
    {
      id: 'demo_maria_lopez',
      name: 'María Fernanda López',
      countryCode: '+52',
      phone: '5548213904',
      frequency: 'semanal',
      nextPaymentDate: yesterday,
      isDemo: true,
      createdAt: `${eightDaysAgo}T10:30:00.000Z`,
      updatedAt: `${eightDaysAgo}T10:30:00.000Z`,
      transactions: [
        {
          id: 'demo_tx_m1',
          type: 'sale',
          date: eightDaysAgo,
          total: 1850,
          createdAt: `${eightDaysAgo}T10:30:00.000Z`,
          items: [
            { id: 'demo_i1', name: 'Juego de Sábanas Queen', quantity: 1, unitPrice: 650 },
            { id: 'demo_i2', name: 'Edredón Matrimonial Reversible', quantity: 1, unitPrice: 1200 },
          ],
        },
        {
          id: 'demo_tx_m2',
          type: 'payment',
          date: eightDaysAgo,
          amount: 350,
          note: 'Abono inicial en efectivo',
          createdAt: `${eightDaysAgo}T10:31:00.000Z`,
        },
      ],
    },
    {
      id: 'demo_carlos_ramirez',
      name: 'Carlos Eduardo Ramírez',
      countryCode: '+52',
      phone: '3319457820',
      frequency: 'quincenal',
      nextPaymentDate: today,
      isDemo: true,
      createdAt: `${fifteenDaysAgo}T14:15:00.000Z`,
      updatedAt: `${sevenDaysAgo}T16:00:00.000Z`,
      transactions: [
        {
          id: 'demo_tx_c1',
          type: 'sale',
          date: fifteenDaysAgo,
          total: 2400,
          createdAt: `${fifteenDaysAgo}T14:15:00.000Z`,
          items: [
            { id: 'demo_i3', name: 'Tenis Deportivos Runner', quantity: 1, unitPrice: 1650 },
            { id: 'demo_i4', name: 'Mochila Urbana Impermeable', quantity: 1, unitPrice: 750 },
          ],
        },
        {
          id: 'demo_tx_c2',
          type: 'payment',
          date: fifteenDaysAgo,
          amount: 600,
          note: 'Anticipo inicial',
          createdAt: `${fifteenDaysAgo}T14:16:00.000Z`,
        },
        {
          id: 'demo_tx_c3',
          type: 'payment',
          date: sevenDaysAgo,
          amount: 400,
          note: 'Transferencia bancaria',
          createdAt: `${sevenDaysAgo}T16:00:00.000Z`,
        },
      ],
    },
  ];
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial: AppData = {
        clients: createDemoClients(),
        whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
        initialized: true,
      };
      saveAppData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      whatsappTemplate:
        typeof parsed.whatsappTemplate === 'string' && parsed.whatsappTemplate.trim()
          ? parsed.whatsappTemplate
          : DEFAULT_WHATSAPP_TEMPLATE,
      initialized: true,
    };
  } catch {
    return {
      clients: createDemoClients(),
      whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
      initialized: true,
    };
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportDataAsJSON(data: AppData): void {
  const payload = {
    app: 'Control de Ventas y Abonos',
    exportedAt: new Date().toISOString(),
    version: 1,
    whatsappTemplate: data.whatsappTemplate,
    clients: data.clients,
  };
  const dateTag = getTodayISO();
  downloadFile(JSON.stringify(payload, null, 2), `respaldo-ventas-abonos-${dateTag}.json`, 'application/json;charset=utf-8');
}

function escapeCSV(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportClientsAsCSV(clients: ClientAccount[]): void {
  const headers = [
    'Cliente',
    'Codigo Pais',
    'Telefono',
    'Frecuencia',
    'Proxima Fecha de Pago',
    'Estado',
    'Total Compras',
    'Total Abonado',
    'Saldo Restante',
  ];

  const rows = clients.map((c) => {
    const s = getClientSummary(c);
    return [
      escapeCSV(c.name),
      escapeCSV(c.countryCode),
      escapeCSV(c.phone),
      escapeCSV(getFrequencyLabel(c.frequency)),
      escapeCSV(s.isSettled ? 'Liquidada' : c.nextPaymentDate),
      escapeCSV(s.urgencyLabel),
      escapeCSV(s.totalSales.toFixed(2)),
      escapeCSV(s.totalPayments.toFixed(2)),
      escapeCSV(s.balance.toFixed(2)),
    ].join(',');
  });

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const dateTag = getTodayISO();
  downloadFile(csv, `clientes-saldos-${dateTag}.csv`, 'text/csv;charset=utf-8');
}

export function parseImportedJSON(rawText: string): {
  valid: boolean;
  data?: AppData;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.clients)) {
      return { valid: false, error: 'El archivo no tiene el formato válido de respaldo.' };
    }
    const validClients: ClientAccount[] = parsed.clients.filter(
      (c: unknown) =>
        Boolean(c) &&
        typeof c === 'object' &&
        typeof (c as ClientAccount).id === 'string' &&
        typeof (c as ClientAccount).name === 'string' &&
        Array.isArray((c as ClientAccount).transactions)
    );
    return {
      valid: true,
      data: {
        clients: validClients,
        whatsappTemplate:
          typeof parsed.whatsappTemplate === 'string' && parsed.whatsappTemplate.trim()
            ? parsed.whatsappTemplate
            : DEFAULT_WHATSAPP_TEMPLATE,
        initialized: true,
      },
    };
  } catch {
    return { valid: false, error: 'No se pudo leer el archivo JSON. Verifica que no esté dañado.' };
  }
}
