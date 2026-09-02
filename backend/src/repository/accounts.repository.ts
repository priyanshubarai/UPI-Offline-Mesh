
import type { Account } from "../models/accounts.model.js";

const accounts : Account[] = [
    {
    id: 1,
    name: "Alice",
    vpa: "alice@upi",
    balance: 5000,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 2,
    name: "Bob",
    vpa: "bob@upi",
    balance: 3000,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export const accountsRepository = {
    findAll() : Account[] {
        return accounts;
    },
    findById(id: number) : Account {
        const account = accounts.find((account) => account.id === id);
        if(!account){
            throw new Error(`Account with id ${id} not found`);
        }
        return account;
    }
}