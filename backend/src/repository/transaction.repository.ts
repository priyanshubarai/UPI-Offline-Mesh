import type { Transaction } from "../types/schema.js";

const transactions: Transaction[] = [];
let nextId = 1;

export const transactionRepository = {

    findAll(): Transaction[] {
        return transactions;
    },

    findTop20ByOrderByIdDesc(): Transaction[] {
        return [...transactions]
            .sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
            .slice(0, 20);
    },

    existsByPacketHash(packetHash: string): boolean {
        return transactions.some(
            (transaction) => transaction.packetHash === packetHash
        );
    },

    save(transaction: Transaction): Transaction {

        if (this.existsByPacketHash(transaction.packetHash)) {
            throw new Error(
                `Transaction with packetHash ${transaction.packetHash} already exists`
            );
        }

        if (transaction.id === undefined) {
            transaction.id = nextId++;
        }

        transactions.push(transaction);

        return transaction;
    },
};