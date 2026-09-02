import { z } from "zod";

export const BridgeHeadersSchema = z.object({
  "x-bridge-node-id": z.string().min(1),
  "x-hop-count": z.coerce.number().int().min(0),
});

export const MeshPacketSchema = z.object({
  packetId: z.string().uuid(),
  ttl: z.number().int().min(0),
  createdAt: z.number().int().nonnegative(),
  ciphertext: z.string().min(1),
});

export const PaymentInstructionSchema = z.object({
  payerId: z.string().min(1),
  payeeId: z.string().min(1),
  amount: z.number().positive(),
  signedAt: z.number().int().nonnegative(),
  nonce: z.string().uuid(),
});

export const TransactionStatusSchema = z.enum([
  "PENDING",
  "SETTLED",
  "FAILED",
]);

export const TransactionSchema = z.object({
  packetHash: z.string().length(64), // SHA-256 hash in hex
  senderVpa: z.string().min(1),
  receiverVpa: z.string().min(1),
  amount: z.number().positive(),
  signedAt: z.date(),
  settledAt: z.date(),
  bridgeNodeId: z.string().min(1),
  hopCount: z.number().int().min(0),
  status: TransactionStatusSchema,
});

export type Transaction = z.infer<typeof TransactionSchema>;
export type TransactionStatus = z.infer<typeof TransactionStatusSchema>;
export type PaymentInstruction = z.infer<typeof PaymentInstructionSchema>;
export type MeshPacket = z.infer<typeof MeshPacketSchema>;
export type BridgeHeaders = z.infer<typeof BridgeHeadersSchema>;