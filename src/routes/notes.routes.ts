import { Router } from "express";
import { requireAuth , getUserId } from "../middleware/auth.js";
import { noteCreateSchema, noteUpdateSchema, searchSchema } from "../validators/schemas.js";
import * as notesService from "../services/notes.service.js";
import { validateBody } from "../middleware/validate.js";



const router = Router();

router.use(requireAuth);

router.get("/" , async(req , res , next) =>{
    try{
        const parsed = searchSchema.parse({
            q : req.query.q,
            section : req.query.section,
        });
        const notes = await notesService.listNotes(
            getUserId(req),
            parsed.q,
            parsed.section,
            
        );
        res.json({
            notes
        });
    } catch(error){
        next(error);
    }
});

router.post("/" , validateBody(noteCreateSchema) , async (req , res , next) =>{
    try{
        const note = await notesService.createNote(getUserId(req) , req.body);
        res.status(201).json({
            note
        });
    }catch(error){
        next(error);
    }
});

router.get("/:id" ,  async (req , res , next) => {
    try{
        const note = await notesService.getNote(getUserId(req) , req.params.id as string);
        res.json({
            note
        });
    }catch(error){
        next(error);
    }
});

router.patch("/:id" , validateBody(noteUpdateSchema) , async (req , res , next) =>{
    try{
        const note = await notesService.updateNote(
            getUserId(req),
            req.params.id as string,
            req.body
        );
        res.json({
            note
        });
    }catch(error){
        next(error);
    }
});

router.delete("/:id" , async (req ,res , next) =>{
    try{
        await notesService.deleteNote(getUserId(req) , req.params.id as string);
        res.json({
            ok:true
        });
    }catch(error){
        next(error);
    }
})

export default router;


