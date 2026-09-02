import type { Account } from "../models/accounts.model.js";
import { accountsRepository } from "../repository/accounts.repository.js";
import type { PaymentInstruction } from "../types/schema.js";
import { accountService } from "./accounts.service.js";

export class SettlementService {

    settle(paymentInstruction: PaymentInstruction, packetHash: string, bridgeNodeId: string, hopCount: number) {

        // Validate transaction instructions.
        const senderVpa = paymentInstruction.senderVpa;
        if (!senderVpa) {
            console.log("No sender ID");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_sender_id",
                transactionId: null
            };
        }
        const receiverVpa = paymentInstruction.receiverVpa;
        if (!receiverVpa) {
            console.log("No receiver ID");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_receiver_id",
                transactionId: null
            };
        }
        const amount = paymentInstruction.amount;
        if (amount <= 0) {
            console.log("No amount!");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_amount",
                transactionId: null
            };
        }

        //get sender
        const sender: Account = accountService.getAccountByVpa(senderVpa);
        if (!sender) {
            console.log("No sender account found");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_sender_account",
                transactionId: null
            };
        }
        
        //get receiver
        const receiver: Account = accountService.getAccountByVpa(receiverVpa);
        if (!receiver) {
            console.log("No receiver account found");
            return {
                outcome: "INVALID",
                packetHash,
                reason: "no_sender_account",
                transactionId: null
            };
        }


        //check sender balance;
        if (sender.balance < amount) {
            console.log("Insufficient balance");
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
        //create transaction object
        //save transaction
        
    }
}