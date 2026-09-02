import { accountsRepository } from "../repository/accounts.repository.js";
import type { Account } from "../models/accounts.model.js";

export class AccountService {

    static getAllAccounts() : Account[] {
        return accountsRepository.findAll();
    }

    static getAccountById(id: number) : Account {
        return accountsRepository.findById(id);
    }

    static getAccountByVpa(vpa: string) : Account {
        return accountsRepository.findByVpa(vpa);
    }
}