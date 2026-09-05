import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { useShallow } from 'zustand/react/shallow';
import type { Device } from '@/types/mesh';
import type { MeshPacket } from '@/api/types';
import type { ActivityEvent } from '@/types/activity';
import type { MeshTopology, FourGStatus } from '@/types/mesh';
import { rng } from '@/lib/utils/rng';
import { initialDevices, initialTopology, formatTimestamp } from '@/lib/mockData';

const STORAGE_VERSION = 2;

const migrate = (persistedState: unknown, version: number) => {
  if (version === 0 || version === 1) {
    const currentDevices = initialDevices;
    const currentTopology = initialTopology;

    const persisted = persistedState as { devices?: Device[]; topology?: MeshTopology } | null;
    const persistedDevices = persisted?.devices ?? [];

    const mergedDevices = currentDevices.map((currentDevice) => {
      persistedDevices.find((d: Device) => d.id === currentDevice.id);
      return {
        ...currentDevice,
        has4G: false,
        packetCount: 0,
      };
    });

    const mergedTopology = { ...currentTopology };

    return {
      ...(persisted ?? {}),
      devices: mergedDevices,
      topology: mergedTopology,
    };
  }
  return persistedState;
};

interface MeshState {
  devices: Device[];
  topology: MeshTopology;
  packets: Record<string, MeshPacket[]>;
  packetVisited: Record<string, Set<string>>;
  activity: ActivityEvent[];
  uploadedPacketIds: string[];
  connectivityIntervalId: number | null;
  
  injectPacket: (deviceId: string, packet: MeshPacket) => void;
  movePacket: (packetId: string, fromDeviceId: string, toDeviceId: string) => void;
  gossipFullCycle: () => boolean;
  resetMesh: () => void;
  addActivity: (message: string) => void;
  clearActivity: () => void;
  getPackets: (deviceId: string) => MeshPacket[];
  getPacketCount: (deviceId: string) => number;
  markPacketUploaded: (packetId: string) => void;
  clearUploadedPackets: () => void;
  startConnectivitySimulator: () => void;
  stopConnectivitySimulator: () => void;
  setDevice4G: (deviceId: string, has4G: boolean) => void;
  get4GStatus: () => FourGStatus;
}

export const useMeshStore = create<MeshState>()(
  devtools(
    persist(
      immer((set, get) => ({
        devices: initialDevices,
        topology: initialTopology,
        packets: {},
        packetVisited: {},
        activity: [],
        uploadedPacketIds: [],
        connectivityIntervalId: null,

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
            
            state.packetVisited[packet.packetId] = new Set([deviceId]);
            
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

        gossipFullCycle: () => {
          const { packets, topology, packetVisited } = get();
          let anyMoved = false;
          
          for (const [deviceId, devicePackets] of Object.entries(packets)) {
            if (devicePackets.length === 0) continue;
            
            for (const packet of [...devicePackets].reverse()) {
              if (packet.ttl <= 0) continue;
              
              if (!packetVisited[packet.packetId]) {
                packetVisited[packet.packetId] = new Set([deviceId]);
              }
              const visited = packetVisited[packet.packetId];
              
              const queue: [string, number][] = [[deviceId, packet.ttl]];
              const newLocations: Map<string, MeshPacket> = new Map();
              
              while (queue.length > 0) {
                const [current, ttl] = queue.shift()!;
                if (ttl <= 0) continue;
                
                const neighbors = topology[current] || [];
                
                for (const neighbor of neighbors) {
                  if (visited.has(neighbor)) continue;
                  
                  visited.add(neighbor);
                  
                  const forwardedPacket: MeshPacket = {
                    ...packet,
                    ttl: ttl - 1,
                  };
                  
                  newLocations.set(neighbor, forwardedPacket);
                  
                  queue.push([neighbor, ttl - 1]);
                }
              }
              
              if (newLocations.size > 0) {
                set((state) => {
                  state.packets[deviceId] = state.packets[deviceId].filter(p => p.packetId !== packet.packetId);
                  
                  for (const [neighborId, p] of newLocations) {
                    if (!state.packets[neighborId]) state.packets[neighborId] = [];
                    state.packets[neighborId].push(p);
                    
                    const dev = state.devices.find(d => d.id === neighborId);
                    if (dev) {
                      dev.packetCount = state.packets[neighborId].length;
                    }
                  }
                  
                  const origDev = state.devices.find(d => d.id === deviceId);
                  if (origDev) {
                    origDev.packetCount = state.packets[deviceId].length;
                  }
                  
                  for (const neighborId of newLocations.keys()) {
                    state.activity.push({
                      timestamp: formatTimestamp(),
                      message: `Packet forwarded to ${neighborId} (TTL: ${packet.ttl - 1})`,
                    });
                    
                    const dev = state.devices.find(d => d.id === neighborId);
                    if (dev?.has4G) {
                      state.activity.push({
                        timestamp: formatTimestamp(),
                        message: `Packet reached 4G-connected device: ${neighborId}`,
                      });
                    }
                  }
                });
                
                anyMoved = true;
              }
            }
          }
          
          return anyMoved;
        },

        resetMesh: () => {
          get().stopConnectivitySimulator();
          set((state) => {
            state.devices = initialDevices.map(d => ({ ...d, packetCount: 0, has4G: false }));
            state.topology = initialTopology;
            state.packets = {};
            state.packetVisited = {};
            state.activity = [];
            state.uploadedPacketIds = [];
            state.activity.push({
              timestamp: formatTimestamp(),
              message: 'Mesh and cache reset',
            });
          });
          get().startConnectivitySimulator();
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

        startConnectivitySimulator: () => {
          const { connectivityIntervalId } = get();
          if (connectivityIntervalId) return;
          
          const id = window.setInterval(() => {
            const { devices } = get();
            const changes: { id: string; has4G: boolean }[] = [];
            
            for (const device of devices) {
              if (rng.nextFloat() < 0.15) {
                const newHas4G = !device.has4G;
                changes.push({ id: device.id, has4G: newHas4G });
                
                if (newHas4G) {
                  const duration = rng.nextRange(5000, 15000);
                  setTimeout(() => {
                    get().setDevice4G(device.id, false);
                  }, duration);
                }
              }
            }
            
            if (changes.length > 0) {
              set((state) => {
                for (const { id, has4G } of changes) {
                  const device = state.devices.find(d => d.id === id);
                  if (device) {
                    device.has4G = has4G;
                    state.activity.push({
                      timestamp: formatTimestamp(),
                      message: `${device.name} 4G ${has4G ? 'connected' : 'disconnected'}`,
                    });
                  }
                }
              });
            }
          }, 3000);
          
          set({ connectivityIntervalId: id });
        },

        stopConnectivitySimulator: () => {
          const { connectivityIntervalId } = get();
          if (connectivityIntervalId) {
            clearInterval(connectivityIntervalId);
            set({ connectivityIntervalId: null });
          }
        },

        setDevice4G: (deviceId: string, has4G: boolean) => {
          set((state) => {
            const device = state.devices.find(d => d.id === deviceId);
            if (device) device.has4G = has4G;
          });
        },

        get4GStatus: () => {
          const { devices } = get();
          const connected = devices.filter(d => d.has4G);
          return {
            count: connected.length,
            deviceNames: connected.map(d => d.name),
            hasAny: connected.length > 0,
          };
        },
      })),
      {
        name: 'upi-mesh-storage',
        version: STORAGE_VERSION,
        migrate,
        partialize: (state) => ({
          devices: state.devices.map((d) => ({ id: d.id, name: d.name, type: d.type })),
          topology: state.topology,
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
    gossipFullCycle: state.gossipFullCycle,
    resetMesh: state.resetMesh,
    addActivity: state.addActivity,
    clearActivity: state.clearActivity,
    getPackets: state.getPackets,
    getPacketCount: state.getPacketCount,
    markPacketUploaded: state.markPacketUploaded,
    clearUploadedPackets: state.clearUploadedPackets,
    startConnectivitySimulator: state.startConnectivitySimulator,
    stopConnectivitySimulator: state.stopConnectivitySimulator,
    setDevice4G: state.setDevice4G,
    get4GStatus: state.get4GStatus,
  }))
);