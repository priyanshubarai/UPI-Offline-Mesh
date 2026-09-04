export interface MeshPacket {
  packetId: string;
  ttl: number;
  createdAt: number;
  ciphertext: string;
}

export interface DemoPaymentRequest {
  senderVpa: string;
  receiverVpa: string;
  amount: number;
  pinHash: string;
}

export interface BridgeIngestRequest {
  data: MeshPacket;
}

export interface BackendAccount {
  id: number;
  name: string;
  vpa: string;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackendTransaction {
  id: number;
  packetHash: string;
  senderVpa: string;
  receiverVpa: string;
  amount: number;
  signedAt: string;
  settledAt: string;
  bridgeNodeId: string;
  hopCount: number;
  status: 'SETTLED' | 'REJECTED';
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface BridgeIngestResponse {
  ingestResult: unknown;
  ingestedAt: string;
  recordsProcessed: number;
}

export interface AccountsResponseData {
  accounts: BackendAccount[];
  total: number;
  retrievedAt: string;
}

export interface TransactionsResponseData {
  transactions: BackendTransaction[];
  total: number;
  retrievedAt: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}