import { apiClient } from './client';
import type { MeshPacket, BridgeIngestResponse } from './types';

export async function ingestPacket(
  packet: MeshPacket,
  bridgeNodeId: string,
  hopCount: number
): Promise<{ success: boolean; message: string; data: BridgeIngestResponse }> {
  return apiClient.post<{ success: boolean; message: string; data: BridgeIngestResponse }>(
    '/bridge/ingest',
    { data: packet },
    {
      headers: {
        'x-bridge-node-id': bridgeNodeId,
        'x-hop-count': String(hopCount),
      },
    }
  );
}