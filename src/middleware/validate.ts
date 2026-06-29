import type { Response , Request , NextFunction } from "express";
import type { ZodSchema } from "zod";

export function validateBody (schema : ZodSchema){
    return (req:Request , res : Response , next : NextFunction) => {
        const result = schema.safeParse(req.body);
        if(!result.success){
            return res.status(400).json({
                error:"Validation Failed",
            });
        }
        req.body = result.data;
        next();
    }
}