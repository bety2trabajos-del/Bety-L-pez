import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-medium text-amber-900 flex items-center justify-center gap-2">
      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
      <span>Modo sin conexión — Tus ventas y abonos se guardan localmente en este dispositivo.</span>
    </div>
  );
};
