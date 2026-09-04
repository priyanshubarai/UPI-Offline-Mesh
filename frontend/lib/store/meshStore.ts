import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { useShallow } from 'zustand/react/shallow';
import type { Device } from '@/types/mesh';
import type { MeshPacket } from '@/api/types';
import type { ActivityEvent } from '@/types/activity';

interface MeshState {
  devices: Device[];
  packets: Record<string, MeshPacket[]>;
  activity: ActivityEvent[];
  uploadedPacketIds: string[];
  
  injectPacket: (deviceId: string, packet: MeshPacket) => void;
  movePacket: (packetId: string, fromDeviceId: string, toDeviceId: string) => void;
  gossipStep: () => boolean;
  resetMesh: () => void;
  addActivity: (message: string) => void;
  clearActivity: () => void;
  getPackets: (deviceId: string) => MeshPacket[];
  getPacketCount: (deviceId: string) => number;
  markPacketUploaded: (packetId: string) => void;
  clearUploadedPackets: () => void;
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
        uploadedPacketIds: [],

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

        gossipStep: () => {
          const { packets } = get();
          
          let currentStep = -1;
          let packetToMove: MeshPacket | null = null;
          let fromDevice = '';
          
          for (let i = 0; i < GOSSIP_PATH.length; i++) {
            const device = GOSSIP_PATH[i];
            const devicePackets = packets[device] || [];
            if (devicePackets.length > 0) {
              currentStep = i;
              packetToMove = devicePackets[devicePackets.length - 1];
              fromDevice = device;
            }
          }
          
          if (currentStep === -1 || currentStep >= GOSSIP_PATH.length - 1 || !packetToMove) {
            return false;
          }
          
          const toDevice = GOSSIP_PATH[currentStep + 1];
          
          get().movePacket(packetToMove.packetId, fromDevice, toDevice);
          
          set((state) => {
            const movedPackets = state.packets[toDevice] || [];
            const movedPacket = movedPackets.find((p) => p.packetId === packetToMove!.packetId);
            if (movedPacket) {
              movedPacket.ttl -= 1;
            }
          });
          
          get().addActivity(`Packet forwarded to ${toDevice} (TTL: ${packetToMove.ttl - 1})`);
          
          if (toDevice === 'phone-bridge') {
            get().addActivity('Packet reached phone-bridge');
          }
          
          return true;
        },

        resetMesh: () => {
          set((state) => {
            state.devices = initialDevices.map((d) => ({ ...d, packetCount: 0 }));
            state.packets = {};
            state.activity = [];
            state.uploadedPacketIds = [];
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

        markPacketUploaded: (packetId: string) => {
          set((state) => {
            if (!state.uploadedPacketIds.includes(packetId)) {
              state.uploadedPacketIds.push(packetId);
            }
          });
        },

        clearUploadedPackets: () => {
          set((state) => {
            state.uploadedPacketIds = [];
          });
        },
      })),
      {
        name: 'upi-mesh-storage',
        partialize: (state) => ({
          devices: state.devices,
          packets: state.packets,
          activity: state.activity,
          uploadedPacketIds: state.uploadedPacketIds,
        }),
      }
    ),
    { name: 'mesh-store' }
  )
);

export const useDevices = () => useMeshStore((state) => state.devices);
export const usePackets = () => useMeshStore((state) => state.packets);
export const useActivity = () => useMeshStore((state) => state.activity);
export const useUploadedPacketIds = () => useMeshStore((state) => state.uploadedPacketIds);
export const useMeshActions = () => useMeshStore(
  useShallow((state) => ({
    injectPacket: state.injectPacket,
    movePacket: state.movePacket,
    gossipStep: state.gossipStep,
    resetMesh: state.resetMesh,
    addActivity: state.addActivity,
    clearActivity: state.clearActivity,
    getPackets: state.getPackets,
    getPacketCount: state.getPacketCount,
    markPacketUploaded: state.markPacketUploaded,
    clearUploadedPackets: state.clearUploadedPackets,
  }))
);