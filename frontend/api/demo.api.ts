import { apiClient } from './client';
import type { DemoPaymentRequest, MeshPacket } from './types';

export async function sendDemoPayment(
  payload: DemoPaymentRequest
): Promise<MeshPacket> {
  return apiClient.post<MeshPacket>('/demo/send', payload);
}