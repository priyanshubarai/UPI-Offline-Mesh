import type { Request, Response } from "express";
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
    const {data} = req.body;
    if (!data) {
      res.status(400).json({
        success: false,
        message: "Data payload is required",
      });
      return;
    }

    const packet = MeshPacketSchema.parse(req.body.data);
    const headers = BridgeHeadersSchema.parse(req.headers);

    const bridgeNodeId = headers["x-bridge-node-id"];
    const hopCount = headers["x-hop-count"];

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
