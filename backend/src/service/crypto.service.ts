import crypto from "crypto";
import fs from "fs";
import type { PaymentInstruction } from "../types/schema.js";

export class Crypto {
  static GCM_IV_BYTES = 12;
  static GCM_TAG_BITS = 128;
  static RSA_ENCRYPTED_KEY_BYTES = 256; // for 2048-bit RSA
  static AES_KEY_BITS = 256;

  hashCipherText(base64Ciphertext: string): string {
    return crypto
      .createHash("sha256")
      .update(base64Ciphertext, "utf8")
      .digest("hex");
  }

  decrypt(base64Ciphertext: string) {
    //json string to original bytes
    const all = Buffer.from(base64Ciphertext, "base64");

    //validate base64 minimum size = | RSA Encrypted AESKey | IV (12 bytes)  | AES Ciphertext (N - variabl len)  | Auth Tag (16)  |
    if (
      all.length <
      Crypto.RSA_ENCRYPTED_KEY_BYTES +
        Crypto.GCM_IV_BYTES +
        Crypto.GCM_TAG_BITS / 8
    ) {
      return;
    }

    //unpack
    const encryptedAesKey = all.subarray(0, Crypto.RSA_ENCRYPTED_KEY_BYTES);
    const iv = all.subarray(
      Crypto.RSA_ENCRYPTED_KEY_BYTES,
      Crypto.RSA_ENCRYPTED_KEY_BYTES + Crypto.GCM_IV_BYTES,
    );
    const authTag = all.subarray(all.length - Crypto.GCM_TAG_BITS);
    const aesCiphertext = all.subarray(
      Crypto.RSA_ENCRYPTED_KEY_BYTES + Crypto.GCM_IV_BYTES,
      all.length - Crypto.GCM_TAG_BITS,
    );

    //RSA-decrypt the AES key.
    const privateKey =
      fs.readFileSync("@/keys/private.pem", "utf8") ||
      process.env.RSA_PRIVATE_KEY;

    if (!privateKey) return;
    const aesKey = crypto.privateDecrypt(
      {
        key: privateKey, // from PEM
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: "sha256",
      },
      encryptedAesKey, // Buffer
    );

    // Create AES-GCM decipher by decrytion using aesKey
    const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, iv);

    // Supply authentication tag
    decipher.setAuthTag(authTag);

    // Decrypt and verify
    const plaintext = Buffer.concat([
      decipher.update(aesCiphertext),   //decypt aes ciphertext
      decipher.final(),                 //verify authTag (may throw exception);
    ]);

    const json = plaintext.toString("utf8");
    const paymentInstruction: PaymentInstruction = JSON.parse(json);
    return paymentInstruction;
  }
}
