import type { MeshPacket } from "../types/schema.js";
import { Crypto } from "./crypto.service.js";
import { IdempotencyService } from "./idempotency.service.js";

export class IngestService {
  static maxAgeSeconds = 86400;

  public ingest = (
    packet: MeshPacket,
    bridgeNodeId: string,
    hopCount: number,
  ) => {
    const crypto = new Crypto();

    const packetHash = crypto.hashCipherText(packet.ciphertext);

    //idempotency gate (for duplicate packet storm protection)
    if (!IdempotencyService.claim(packetHash)) {
      return;
    }

    //decrypt (RSA decrpytion + AES decryption + authTag verification) error detection
    const paymentInstruction = crypto.decrypt(packet.ciphertext);
    if(!paymentInstruction){
        console.log("No payment Instruction!");
        return;
    }

    //Freshness Check (for replay attack protection)
    const ageSeconds = Math.floor((Date.now() - paymentInstruction.signedAt) / 1000);
    if (ageSeconds > IngestService.maxAgeSeconds) {
      console.log("Stale packet");
      return;
    }
    if (ageSeconds < -300) {
      console.log("future dated packet");
      return;
    }

    //settlement
    

    return paymentInstruction;
  };
}
