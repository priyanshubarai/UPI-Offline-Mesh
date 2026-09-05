'use client';

import { Device } from '@/types/mesh';
import { Badge } from '@/components/ui';

interface MeshDeviceCardProps {
  device: Device;
}

export const MeshDeviceCard = ({ device }: MeshDeviceCardProps) => {
  return (
    <div
      className={`
        flex items-center justify-between gap-3
        px-3 py-2.5 rounded-[var(--radius-input)]
        bg-[var(--card-bg)] border border-[var(--card-border)]
        ${device.has4G ? 'bg-[var(--badge-4g-bg)]/50 border-[var(--badge-4g-text)]/20' : ''}
        transition-colors duration-150
      `}
      role="listitem"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span className="text-[11px] text-[var(--text-muted)] uppercase tracking-wide">
          {device.type}
        </span>
        <code className="font-mono text-[13px] text-[var(--text-primary)] truncate">
          {device.name}
        </code>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <Badge variant={device.has4G ? '4g' : 'offline'} size="sm">
          {device.has4G ? 'CONNECTED' : 'OFFLINE'}
        </Badge>
        <span className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
          {device.packetCount} packet{device.packetCount !== 1 ? 's' : ''}
        </span>
      </div>
    </div>
  );
};