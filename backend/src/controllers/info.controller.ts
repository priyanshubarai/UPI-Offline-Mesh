import type { Request, Response } from "express";
import { AccountService } from "../service/accounts.service.js";

/**
 * Get accounts information
 * GET /info/accounts
 */
export const getAccounts = async (req: Request, res: Response): Promise<void> => {
  try {
    const accounts = AccountService.getAllAccounts();
    res.status(200).json({
      success: true,
      message: "Accounts retrieved successfully",
      data: {
        accounts,
        total: accounts.length,
        retrievedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error retrieving accounts",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Get transactions information
 * GET /info/transactions
 */
export const getTransactions = async (req: Request, res: Response): Promise<void> => {
  try {
    // TODO: Implement transactions retrieval logic
    res.status(200).json({
      success: true,
      message: "Transactions retrieved successfully",
      data: {
        transactions: [],
        total: 0,
        retrievedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error retrieving transactions",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
