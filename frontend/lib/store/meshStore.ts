import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type { Device } from '@/types/mesh';
import type { MeshPacket } from '@/api/types';
import type { ActivityEvent } from '@/types/activity';

interface MeshState {
  devices: Device[];
  packets: Record<string, MeshPacket[]>;
  activity: ActivityEvent[];
  
  injectPacket: (deviceId: string, packet: MeshPacket) => void;
  movePacket: (packetId: string, fromDeviceId: string, toDeviceId: string) => void;
  gossipRound: (senderDeviceId: string) => void;
  resetMesh: () => void;
  addActivity: (message: string) => void;
  clearActivity: () => void;
  getPackets: (deviceId: string) => MeshPacket[];
  getPacketCount: (deviceId: string) => number;
}

const initialDevices: Device[] = [
  { id: 'phone-bridge', name: 'phone-bridge', status: '4G', packetCount: 0, isBridge: true },
  { id: 'phone-alice', name: 'phone-alice', status: 'OFFLINE', packetCount: 0 },
  { id: 'phone-stranger2', name: 'phone-stranger2', status: 'OFFLINE', packetCount: 0 },
  { id: 'phone-stranger1', name: 'phone-stranger1', status: 'OFFLINE', packetCount: 0 },
  { id: 'phone-stranger3', name: 'phone-stranger3', status: 'OFFLINE', packetCount: 0 },
];

const GOSSIP_PATH = [
  'phone-alice',
  'phone-stranger1',
  'phone-stranger2',
  'phone-stranger3',
  'phone-bridge',
];

const formatTimestamp = (): string => {
  const now = new Date();
  return now.toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export const useMeshStore = create<MeshState>()(
  devtools(
    persist(
      immer((set, get) => ({
        devices: initialDevices,
        packets: {},
        activity: [],

        injectPacket: (deviceId: string, packet: MeshPacket) => {
          set((state) => {
            if (!state.packets[deviceId]) {
              state.packets[deviceId] = [];
            }
            state.packets[deviceId].push(packet);
            
            const device = state.devices.find((d) => d.id === deviceId);
            if (device) {
              device.packetCount = state.packets[deviceId].length;
            }
            
            state.activity.push({
              timestamp: formatTimestamp(),
              message: `Packet injected into ${deviceId}`,
            });
          });
        },

        movePacket: (packetId: string, fromDeviceId: string, toDeviceId: string) => {
          set((state) => {
            const fromPackets = state.packets[fromDeviceId] || [];
            const packetIndex = fromPackets.findIndex((p) => p.packetId === packetId);
            
            if (packetIndex === -1) return;
            
            const [packet] = fromPackets.splice(packetIndex, 1);
            
            if (!state.packets[toDeviceId]) {
              state.packets[toDeviceId] = [];
            }
            state.packets[toDeviceId].push(packet);
            
            const fromDevice = state.devices.find((d) => d.id === fromDeviceId);
            if (fromDevice) {
              fromDevice.packetCount = state.packets[fromDeviceId]?.length || 0;
            }
            
            const toDevice = state.devices.find((d) => d.id === toDeviceId);
            if (toDevice) {
              toDevice.packetCount = state.packets[toDeviceId].length;
            }
            
            state.activity.push({
              timestamp: formatTimestamp(),
              message: `Packet forwarded to ${toDeviceId}`,
            });
          });
        },

        gossipRound: (senderDeviceId: string) => {
          const { packets } = get();
          const senderPackets = packets[senderDeviceId] || [];
          
          if (senderPackets.length === 0) return;

          set((state) => {
            state.activity.push({
              timestamp: formatTimestamp(),
              message: 'Gossip round started',
            });
          });

          let step = 0;

          const interval = setInterval(() => {
            if (step < GOSSIP_PATH.length) {
              const deviceName = GOSSIP_PATH[step];
              
              if (deviceName === senderDeviceId) {
                get().movePacket(senderPackets[0].packetId, senderDeviceId, deviceName);
              } else if (step > 0) {
                const prevDevice = GOSSIP_PATH[step - 1];
                const packetsOnPrev = get().packets[prevDevice] || [];
                const packetToMove = packetsOnPrev[packetsOnPrev.length - 1];
                if (packetToMove) {
                  get().movePacket(packetToMove.packetId, prevDevice, deviceName);
                }
              }
              step++;
            } else {
              clearInterval(interval);
              get().addActivity('Packet reached phone-bridge');
            }
          }, 300);
        },

        resetMesh: () => {
          set((state) => {
            state.devices = initialDevices.map((d) => ({ ...d, packetCount: 0 }));
            state.packets = {};
            state.activity = [];
            state.activity.push({
              timestamp: formatTimestamp(),
              message: 'Mesh and cache reset',
            });
          });
        },

        addActivity: (message: string) => {
          set((state) => {
            state.activity.push({
              timestamp: formatTimestamp(),
              message,
            });
          });
        },

        clearActivity: () => {
          set((state) => {
            state.activity = [];
          });
        },

        getPackets: (deviceId: string) => {
          return get().packets[deviceId] || [];
        },

        getPacketCount: (deviceId: string) => {
          return get().packets[deviceId]?.length || 0;
        },
      })),
      {
        name: 'upi-mesh-storage',
        partialize: (state) => ({
          devices: state.devices,
          packets: state.packets,
          activity: state.activity,
        }),
      }
    ),
    { name: 'mesh-store' }
  )
);

export const useDevices = () => useMeshStore((state) => state.devices);
export const usePackets = () => useMeshStore((state) => state.packets);
export const useActivity = () => useMeshStore((state) => state.activity);
export const useMeshActions = () => useMeshStore((state) => ({
  injectPacket: state.injectPacket,
  movePacket: state.movePacket,
  gossipRound: state.gossipRound,
  resetMesh: state.resetMesh,
  addActivity: state.addActivity,
  clearActivity: state.clearActivity,
  getPackets: state.getPackets,
  getPacketCount: state.getPacketCount,
}));