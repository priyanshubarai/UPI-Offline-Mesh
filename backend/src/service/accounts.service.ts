import { accountsRepository } from "../repository/accounts.repository.js";
import type { Account } from "../models/accounts.model.js";

export const accountService = {
    getAllAccounts : () => {
        return accountsRepository.findAll();
    },
    getAccountById : (id: number) : Account => {
        return accountsRepository.findById(id);
    },
    getAccountByVpa : (vpa: string) : Account => {
        return accountsRepository.findByVpa(vpa);
    }
}   