import type { Response , Request , NextFunction } from "express";
import type { ZodSchema } from "zod";

export function validateBody (schema : ZodSchema){
    return (req:Request , res : Response , next : NextFunction) => {
        const result = schema.safeParse(req.body);
        if(!result.success){
            console.log(result.error.flatten());

            return res.status(400).json({
                error:"Validation Failed",
                details : result.error.flatten(),
            });
        }
        req.body = result.data;
        next();
    }
}