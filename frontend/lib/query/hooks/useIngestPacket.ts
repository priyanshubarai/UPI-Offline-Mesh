import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ingestPacket } from '@/api/bridge.api';
import { useMeshActions } from '@/lib/store/meshStore';
import { queryKeys } from '../queryKeys';
import type { MeshPacket } from '@/api/types';

export function useIngestPacket(options?: {
  onSuccess?: () => void;
  onError?: () => void;
}) {
  const queryClient = useQueryClient();
  const { addActivity } = useMeshActions();

  return useMutation({
    mutationFn: ({ packet, bridgeNodeId, hopCount }: { packet: MeshPacket; bridgeNodeId: string; hopCount: number }) =>
      ingestPacket(packet, bridgeNodeId, hopCount),
    onSuccess: () => {
      addActivity('Bridge uploaded packet');
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts });
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions });
      options?.onSuccess?.();
    },
    onError: (error: Error) => {
      addActivity(`Bridge upload failed: ${error.message}`);
      options?.onError?.();
    },
  });
}