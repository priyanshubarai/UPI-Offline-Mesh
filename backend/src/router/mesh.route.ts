import { Router } from "express";
import { injectMeshData, getMeshGossip, flushMeshData } from "../controllers/mesh.controller.js";

const meshRouter: Router = Router();

meshRouter.all("/health",(_req,res)=>{
    return res.status(200).json({
        success: true,
        message: "OK",
        data: {
            status: "healthy",
            timestamp: new Date().toISOString(),
        },
    })
})

meshRouter.get("/inject", injectMeshData);
meshRouter.get("/gossip", getMeshGossip);
meshRouter.get("/flush", flushMeshData);

export default meshRouter;