import type { MeshPacket } from "../models/meshPacket.model.js";
import { Crypto } from "./crypto.service.js";
import { IdempotencyService } from "./idempotency.service.js";
import { SettlementService } from "./settlement.service.js";

export class IngestService {
  static maxAgeSeconds = 86400;

  public ingest = (
    packet: MeshPacket,
    bridgeNodeId: string,
    hopCount: number,
  ) => {
    const crypto = new Crypto();

    //hash ciphertext
    const packetHash = crypto.hashCipherText(packet.ciphertext);

    //idempotency gate (for duplicate packet storm protection)
    const idempotencyService = new IdempotencyService();
    if (!idempotencyService.claim(packetHash)) {
      return {
        outcome: "DUPLICATE_DROPPED",
        packetHash,
        reason: "duplicate_packet",
        transactionId: null
      };
    }

    //decrypt (RSA decrpytion + AES decryption + authTag verification) error detection
    let paymentInstruction;
    try {
      paymentInstruction = crypto.decrypt(packet.ciphertext);
      if (!paymentInstruction) {
        if (process.env.NODE_ENV !== "production") console.log("No payment Instruction!");
        return {
          outcome: "INVALID",
          packetHash,
          reason: "no_payment_instruction",
          transactionId: null
        };
      }
    } catch {
      return {
        outcome: "INVALID",
        packetHash,
        reason: "decryption_failed",
        transactionId: null
      };
    }

    //Freshness Check (for replay attack protection)
    const ageSeconds = Math.floor((Date.now() - paymentInstruction.signedAt) / 1000);
    if (ageSeconds > IngestService.maxAgeSeconds) {
      if (process.env.NODE_ENV !== "production") console.log("Stale packet");
      return {
        outcome: "INVALID",
        packetHash,
        reason: "stale_packet",
        transactionId: null
      };
    }
    if (ageSeconds < -300) {
      if (process.env.NODE_ENV !== "production") console.log("future dated packet");
      return {
        outcome: "INVALID",
        packetHash,
        reason: "future_dated_packet",
        transactionId: null
      };
    }

    //settlement
    const settlementService = new SettlementService();
    const transaction = settlementService.settle(paymentInstruction, packetHash, bridgeNodeId, hopCount);

    if ('id' in transaction) {
      return {
        outcome: "SETTLED",
        packetHash,
        reason: null,
        transactionId: transaction.id ?? null
      };
    }

    // Error case - transaction has outcome, reason, etc.
    return {
      outcome: transaction.outcome,
      packetHash,
      reason: transaction.reason,
      transactionId: null
    };
  };
}
