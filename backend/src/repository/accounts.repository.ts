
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
  {
    id: 3,
    name: "Carol",
    vpa: "carol@upi",
    balance: 4000,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 4,
    name: "Dave",
    vpa: "dave@upi",
    balance: 3500,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export const accountsRepository = {
    findAll() : Account[] {
        return accounts;
    },
    findByVpa(vpa: string) : Account {
        const account = accounts.find((account) => account.vpa === vpa);
        if(!account){
            throw new Error(`Account with vpa ${vpa} not found`);
        }
        return account;
    },
    findById(id: number) : Account {
        const account = accounts.find((account) => account.id === id);
        if(!account){
            throw new Error(`Account with id ${id} not found`);
        }
        return account;
    },
    save(account: Account): Account {
        // update existing account
        return account;
    }
    
}