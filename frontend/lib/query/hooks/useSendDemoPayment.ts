import { useMutation } from '@tanstack/react-query';
import { sendDemoPayment } from '@/api/demo.api';
import { useMeshActions } from '@/lib/store/meshStore';

export function useSendDemoPayment() {
  const { injectPacket, addActivity } = useMeshActions();

  return useMutation({
    mutationFn: sendDemoPayment,
    onSuccess: (packet) => {
      injectPacket('phone-alice', packet);
      addActivity(`Packet injected into phone-alice`);
    },
    onError: (error: Error) => {
      addActivity(`Failed to inject packet: ${error.message}`);
    },
  });
}