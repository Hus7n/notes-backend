import { Router } from "express";
import { getUserId, requireAuth } from "../middleware/auth.js";
import * as sharesService from "../services/shares.service.js";
import { validateBody } from "../middleware/validate.js";
import { shareSchema } from "../validators/schemas.js";
import { error } from "node:console";

const router = Router({
    mergeParams : true
});

router.use(requireAuth);

router.get("/" , async (req , res , next) =>{
    try{
        const noteId = (req.params as Record<string , string>).noteId;
        if(!noteId){
            return res.status(400).json({
                error : "Note ID is required"
            });
        }
        const shares = await sharesService.listShares(
            getUserId(req),
            noteId
        );
        res.json({shares})
    } catch (error){
        next(error);
    }
});

router.post("/" , validateBody(shareSchema) , async (req , res , next) =>{
    try{
        const noteId = (req.params as Record<string , string>).noteId;
        if(!noteId){
            return res.status(400).json({
                error : "Note ID is required"
            });
        }
        const share = await sharesService.shareNote(
            getUserId(req),
            noteId,
            req.body.email
        );
        res.status(201).json({
            share
        });
    } catch (error){
        next(error);
    }
});

router.delete("/:shareId" , async (req , res , next) =>{
    try{
        const noteId = (req.params as Record<string , string>).noteId;
        const shareId = (req.params as Record<string , string>).shareId;
        if(!noteId){
            return res.status(400).json({
                error : "Note ID is required"
            });
        }
        if(!shareId){
            return res.status(400).json({
                error : "Share ID is required"
            });
        }
        
        await sharesService.revokeShare(
            getUserId(req),
            noteId,
            shareId
        );
        res.json({
            ok : true
        });
    } catch(error){
        next(error);
    }
});

export default router;
