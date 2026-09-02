import type { Request, Response } from "express";
import type { MeshPacket } from "../types/schema.js";
import { BridgeHeadersSchema, MeshPacketSchema } from "../types/schema.js";
import { IngestService } from "../service/ingest.service.js";

/**
 * Ingest bridge data
 * POST /bridge/ingest
 */
export const ingestBridgeData = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { data } = await req.body.json();
    if (!data) {
      res.status(400).json({
        success: false,
        message: "Data payload is required",
      });
      return;
    }

    const packet = MeshPacketSchema.parse(req.body.data);
    const headers = BridgeHeadersSchema.parse(req.headers);

    const bridgeNodeId: any = headers["x-bridge-node-id"] ?? "unknown";
    const hopCount: number = Number(headers["x-hop-count"]) ?? 0;

    const ingestInstance = new IngestService();
    const ingestResult = ingestInstance.ingest(packet, bridgeNodeId, hopCount);

    res.status(201).json({
      success: true,
      message: "Bridge data ingested successfully",
      data: {
        ingestResult,
        ingestedAt: new Date().toISOString(),
        recordsProcessed: 0,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error ingesting bridge data",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
