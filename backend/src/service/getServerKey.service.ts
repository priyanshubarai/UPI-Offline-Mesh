import fs from "fs";

export const getServerKey = () => {
    const publicKey = fs.readFileSync("keys/public.pem", "utf8") || process.env.RSA_PUBLIC_KEY;
    return publicKey;
}