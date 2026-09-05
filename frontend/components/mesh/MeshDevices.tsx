'use client';

import { MeshDevicesProps } from '@/types/mesh';
import { MeshDeviceCard } from './MeshDeviceCard';
import { Card, CardHeader, CardTitle, CardContent, Badge } from '@/components/ui';

export const MeshDevices = ({ devices }: MeshDevicesProps) => {
  const connectedDevices = devices.filter(d => d.has4G);
  const hasAny4G = connectedDevices.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>MESH DEVICES</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant={hasAny4G ? '4g' : 'offline'} size="sm">
            {hasAny4G 
              ? `${connectedDevices.length} device${connectedDevices.length !== 1 ? 's' : ''} connected to 4G`
              : 'No bridge connection available'}
          </Badge>
        </div>
        <div className="space-y-2">
          {devices.map((device) => (
            <MeshDeviceCard key={device.id} device={device} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
};