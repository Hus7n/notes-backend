import type {Request , Response ,NextFunction} from "express";
import { verifyAccessToken } from "../utils/jwt.js";

export function requireAuth(req : Request , res : Response , next:NextFunction){
    const header = req.headers.authorization;
    if(!header?.startsWith("Bearer")) {
        return res.status(401).json({
            error : "Unauthorized"
        });
    }

    try{
        const token = header.slice(7);
        req.user = verifyAccessToken(token);
        next();
    } catch {
        return res.status(401).json({
            error : "Invalid or expired token"
        });
    }
 }

    export function getUserId (req : Request) : string {
        return req.user!.userId;
    }
