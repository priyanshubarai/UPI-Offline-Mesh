import type { Account } from "../models/accounts.model.js";
import { accountsRepository } from "../repository/accounts.repository.js";
import { transactionRepository } from "../repository/transaction.repository.js";
import type { PaymentInstruction, Transaction } from "../types/schema.js";
import { AccountService } from "./accounts.service.js";

export class SettlementService {

    nextId = 1;

    settle(paymentInstruction: PaymentInstruction, packetHash: string, bridgeNodeId: string, hopCount: number) {

        // Validate transaction instructions.
        const senderVpa = paymentInstruction.senderVpa;
        if (!senderVpa) {
            if (process.env.NODE_ENV !== "production") console.log("No sender ID");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_sender_id",
                transactionId: null
            };
        }
        const receiverVpa = paymentInstruction.receiverVpa;
        if (!receiverVpa) {
            if (process.env.NODE_ENV !== "production") console.log("No receiver ID");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_receiver_id",
                transactionId: null
            };
        }
        const amount = paymentInstruction.amount;
        if (amount <= 0) {
            if (process.env.NODE_ENV !== "production") console.log("No amount!");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_amount",
                transactionId: null
            };
        }

        //get sender
        const sender: Account = AccountService.getAccountByVpa(senderVpa);
        if (!sender) {
            if (process.env.NODE_ENV !== "production") console.log("No sender account found");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_sender_account",
                transactionId: null
            };
        }

        //get receiver
        const receiver: Account = AccountService.getAccountByVpa(receiverVpa);
        if (!receiver) {
            if (process.env.NODE_ENV !== "production") console.log("No receiver account found");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_sender_account",
                transactionId: null
            };
        }


        //check sender balance;
        if (sender.balance < amount) {
            if (process.env.NODE_ENV !== "production") {
              console.warn(
                `Insufficient balance: ${sender.vpa} has ₹${sender.balance}, tried to send ₹${amount}`
              );
            }
            return {
                outcome: "INVALID",
                packetHash,
                reason: "insufficient_balance",
                transactionId: null
            };
        }

        //minus from sender balance
        sender.balance -= amount;
        //add to receiver balance
        receiver.balance += amount;

        //save permanently
        accountsRepository.save(sender);
        accountsRepository.save(receiver);

        //create transaction object
        const tx: Transaction = {
            id: this.nextId++,
            packetHash,
            senderVpa: paymentInstruction.senderVpa,
            receiverVpa: paymentInstruction.receiverVpa,
            amount,
            signedAt: new Date(paymentInstruction.signedAt),
            settledAt: new Date(),
            bridgeNodeId,
            hopCount,
            status: "SETTLED",
        };

        //save transaction
        const savedTransaction = transactionRepository.save(tx);
        if (process.env.NODE_ENV !== "production") {
          console.log(`SETTLED ₹${amount} from ${sender.vpa} to ${receiver.vpa}`);
        }

        return savedTransaction;
    }

    recordRejected(
        instruction: PaymentInstruction,
        packetHash: string,
        bridgeNodeId: string,
        hopCount: number
    ): Transaction | null {

        const tx: Transaction = {
            id: this.nextId++,
            packetHash,
            senderVpa: instruction.senderVpa,
            receiverVpa: instruction.receiverVpa,
            amount: instruction.amount,
            signedAt: new Date(instruction.signedAt),
            settledAt: new Date(),
            bridgeNodeId,
            hopCount,
            status: "REJECTED",
        };

        return transactionRepository.save(tx);
    }
}