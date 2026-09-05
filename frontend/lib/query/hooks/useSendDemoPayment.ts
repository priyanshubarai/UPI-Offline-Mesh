import { useMutation } from '@tanstack/react-query';
import { sendDemoPayment } from '@/api/demo.api';
import { useMeshActions } from '@/lib/store/meshStore';

export function useSendDemoPayment(options?: {
  onSuccess?: () => void;
  onError?: () => void;
}) {
  const { injectPacket, addActivity } = useMeshActions();

  return useMutation({
    mutationFn: sendDemoPayment,
    onSuccess: (packet) => {
      injectPacket('alice', packet);
      addActivity(`Packet injected into alice`);
      options?.onSuccess?.();
    },
    onError: (error: Error) => {
      addActivity(`Failed to inject packet: ${error.message}`);
      options?.onError?.();
    },
  });
}