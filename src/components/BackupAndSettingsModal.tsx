import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppData } from '../types';
import {
  DEFAULT_WHATSAPP_TEMPLATE,
  exportClientsAsCSV,
  exportDataAsJSON,
  parseImportedJSON,
} from '../utils/storage';

interface BackupAndSettingsModalProps {
  data: AppData;
  onClose: () => void;
  onUpdateTemplate: (template: string) => void;
  onRestoreData: (newData: AppData) => void;
  onClearDemoClients: () => void;
  onResetAllData: () => void;
}

export const BackupAndSettingsModal: React.FC<BackupAndSettingsModalProps> = ({
  data,
  onClose,
  onUpdateTemplate,
  onRestoreData,
  onClearDemoClients,
  onResetAllData,
}) => {
  const [templateDraft, setTemplateDraft] = useState(data.whatsappTemplate);
  const [templateSaved, setTemplateSaved] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<AppData | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasDemo = data.clients.some((c) => c.isDemo);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseImportedJSON(String(reader.result || ''));
      if (!result.valid || !result.data) {
        setImportError(result.error || 'Archivo inválido.');
      } else {
        setPendingRestore(result.data);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveTemplate = () => {
    const clean = templateDraft.trim() || DEFAULT_WHATSAPP_TEMPLATE;
    onUpdateTemplate(clean);
    setTemplateDraft(clean);
    setTemplateSaved(true);
    setTimeout(() => setTemplateSaved(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden pt-3 pb-1">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto" />
        </div>

        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 id="backup-modal-title" className="text-lg font-bold text-slate-900 font-display">
              Respaldo y Ajustes
            </h3>
            <p className="text-xs text-slate-500">
              Exporta, restaura tus datos y personaliza el mensaje de WhatsApp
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

        <div className="p-5 overflow-y-auto space-y-6">
          {/* Export / Backup */}
          <section className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 font-display">
              Exportar datos de tu teléfono
            </h4>
            <p className="text-xs text-slate-500">
              Guarda una copia en formato JSON (ideal para restaurar si cambias de teléfono) o CSV (para abrir en Excel).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => exportDataAsJSON(data)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold active:scale-[0.98] transition cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Respaldo JSON</span>
              </button>

              <button
                type="button"
                onClick={() => exportClientsAsCSV(data.clients)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold active:scale-[0.98] transition cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Exportar CSV (Excel)</span>
              </button>
            </div>
          </section>

          {/* Restore JSON */}
          <section className="pt-5 border-t border-slate-100 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 font-display">
              Restaurar respaldo JSON
            </h4>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4 text-slate-600" />
              <span>Seleccionar archivo .json para restaurar</span>
            </button>

            {importError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {importError}
              </p>
            )}

            {pendingRestore && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5">
                <p className="text-xs text-amber-950 font-medium">
                  Se encontraron <strong>{pendingRestore.clients.length} clientes</strong> en el archivo. ¿Deseas restaurarlos? Esto reemplazará los datos actuales de este teléfono.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="flex-1 min-h-[40px] rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreData(pendingRestore);
                      setPendingRestore(null);
                      onClose();
                    }}
                    className="flex-1 min-h-[40px] rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirmar restauración
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Editable WhatsApp Reminder Template */}
          <section className="pt-5 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900 font-display">
                Plantilla de recordatorio WhatsApp
              </h4>
              <button
                type="button"
                onClick={() => setTemplateDraft(DEFAULT_WHATSAPP_TEMPLATE)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Variables disponibles: <code className="font-mono text-slate-700">[Nombre del Cliente]</code>,{' '}
              <code className="font-mono text-slate-700">[Frecuencia]</code>,{' '}
              <code className="font-mono text-slate-700">[Fecha de pago]</code>,{' '}
              <code className="font-mono text-slate-700">[Saldo Restante]</code>
            </p>
            <textarea
              rows={4}
              value={templateDraft}
              onChange={(e) => setTemplateDraft(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
            />
            <button
              type="button"
              onClick={handleSaveTemplate}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
            >
              {templateSaved ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Plantilla guardada</span>
                </>
              ) : (
                <span>Guardar plantilla de mensaje</span>
              )}
            </button>
          </section>

          {/* Data Cleanup */}
          <section className="pt-5 border-t border-slate-100 space-y-2.5">
            <h4 className="text-sm font-bold text-slate-900 font-display">
              Limpieza de datos
            </h4>
            {hasDemo && (
              <button
                type="button"
                onClick={onClearDemoClients}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-slate-500" />
                <span>Borrar los 2 clientes de prueba</span>
              </button>
            )}

            {!confirmResetAll ? (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-50 text-xs font-semibold text-red-700 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Borrar todos los clientes y ventas</span>
              </button>
            ) : (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 space-y-2.5">
                <p className="text-xs font-medium text-red-900">
                  ¿Estás seguro? Se borrarán permanentemente todas las cuentas de este dispositivo.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="flex-1 min-h-[40px] rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmResetAll(false);
                      onClose();
                    }}
                    className="flex-1 min-h-[40px] rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Sí, borrar todo
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
