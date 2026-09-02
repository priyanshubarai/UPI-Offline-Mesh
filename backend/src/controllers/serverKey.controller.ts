import type { Request, Response } from "express";
import { getServerKey } from "../service/getServerKey.service.js";

/**
 * Get server key
 * GET /server-key
 */
export const serverKeyController = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const publicKey = getServerKey();
    if (!publicKey) {
      res
        .status(503)
        .json({ success: false, message: "Public key unavailable" });
    }
    res.status(200).json({
      success: true,
      message: "Server key retrieved successfully",
      data: {
        publicKey,
        algorithm: "RSA-2048 / OAEP-SHA256",
        hybridScheme: "RSA-OAEP encrypts an AES-256-GCM session key",
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error retrieving server key",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
