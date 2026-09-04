export interface Device {
  id: string;
  name: string;
  status: '4G' | 'OFFLINE';
  packetCount: number;
  isBridge?: boolean;
}

export interface MeshDevicesProps {
  devices: Device[];
  onDeviceClick?: (device: Device) => void;
}