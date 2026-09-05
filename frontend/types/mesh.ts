export interface Device {
  id: string;
  name: string;
  has4G: boolean;
  packetCount: number;
  type: 'user' | 'stranger';
}

export interface MeshTopology {
  [deviceId: string]: string[];
}

export interface MeshDevicesProps {
  devices: Device[];
  onDeviceClick?: (device: Device) => void;
}

export interface FourGStatus {
  count: number;
  deviceNames: string[];
  hasAny: boolean;
}