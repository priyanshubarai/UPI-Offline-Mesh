import { Router } from "express";
import { getAccounts, getTransactions } from "../controllers/info.controller.js";

const infoRouter: Router = Router();

infoRouter.all("/health",(_req,res)=>{
    return res.status(200).json({
        success: true,
        message: "OK",
        data: {
            status: "healthy",
            timestamp: new Date().toISOString(),
        },
    })
})

infoRouter.get("/accounts", getAccounts);
infoRouter.get("/transactions", getTransactions);

export default infoRouter;