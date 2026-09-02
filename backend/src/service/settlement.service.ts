import type { PaymentInstruction } from "../types/schema.js";

export class SettlementService{

    settle(paymentInstruction : PaymentInstruction, packetHash : string, bridgeNodeId : string, hopCount : number){
        const sender = paymentInstruction.payerId;
        if(!sender){
            console.log("No sender ID");
            return;
        }
        const receiver = paymentInstruction.payeeId;
        if(!receiver){
            console.log("No receiver ID");
            return;
        }

        const amount = paymentInstruction.amount;
        if(amount<=0){
            console.log("No amount!");
            return;
        }

        //check sender balance;
        //minus from sender balance
        //add to receiver balance
        //save permanently
        //create transaction object
        //save transaction
    }
}