'use client';

import { MeshDevicesProps } from '@/types/mesh';
import { MeshDeviceCard } from './MeshDeviceCard';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui';

export const MeshDevices = ({ devices }: MeshDevicesProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>MESH DEVICES</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {devices.map((device) => (
          <MeshDeviceCard key={device.id} device={device} />
        ))}
      </CardContent>
    </Card>
  );
};