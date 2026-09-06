import { DemoService } from "../service/demo.service.js";
import type { Request, Response } from "express";
import { DemoSendSchema } from "../types/schema.js";

export const demoController = async (req: Request, res: Response)=>{

    const demoService = new DemoService();
    try {
        const parsed = DemoSendSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                error: "Invalid request",
                details: parsed.error.flatten(),
            });
        }

        const packet = demoService.createPacket(
            parsed.data.senderVpa,
            parsed.data.receiverVpa,
            parsed.data.pinHash,
            parsed.data.amount
        );

        return res.status(200).json(packet);

    } catch (error) {
        if (process.env.NODE_ENV !== "production") console.error("Error creating packet:", error);
        return res.status(500).json({ error: "Failed to create packet" });

    }
}
