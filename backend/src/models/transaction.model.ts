import type { Transaction } from "../types/schema.js";

export interface TransactionRepository {
    save(transaction: Transaction): Promise<Transaction>;

    findAll(): Promise<Transaction[]>;

    findTop20ByOrderByIdDesc(): Promise<Transaction[]>;

    existsByPacketHash(packetHash: string): Promise<boolean>;
}