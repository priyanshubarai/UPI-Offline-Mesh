import type { MeshPacket } from "../types/schema.js";
import { Crypto } from "./crypto.service.js"; 
import type { PaymentInstruction } from "../types/schema.js";


export class DemoService {

    private readonly cryptoService = new Crypto();

    createPacket(senderVpa: string, receiverVpa: string, pinHash: string, amount: number): MeshPacket {
        const instruction: PaymentInstruction = {
            senderVpa: senderVpa,
            receiverVpa: receiverVpa,
            pinHash: pinHash,
            amount: amount,
            nonce: crypto.randomUUID(),
            signedAt: Date.now(),
        };

        const ciphertext = this.cryptoService.encrypt(instruction);

        return {
            packetId: crypto.randomUUID(),
            ttl: 5,
            createdAt: Date.now(),
            ciphertext,
        };
    }

}