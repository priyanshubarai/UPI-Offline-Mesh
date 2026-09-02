import { Router } from "express";
import meshRouter from "./mesh.route.js";
import infoRouter from "./info.route.js";
import { serverKeyController } from "../controllers/serverKey.controller.js";
import { ingestBridgeData } from "../controllers/bridge.controller.js";
import {demoController} from "../controllers/demo.controller.js"

const router: Router = Router();

router.all("/health",(_req,res)=>{
    return res.status(200).json({
        success: true,
        message: "OK",
        data: {
            status: "healthy",
            timestamp: new Date().toISOString(),
        },
    })
})

router.get("/server-key", serverKeyController);
router.post("/bridge/ingest", ingestBridgeData);
router.post("/demo/send",demoController)

router.use("/mesh", meshRouter);
router.use("/info", infoRouter);

export default router;