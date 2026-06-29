import { Router } from "express";
import multer from "multer";
import { getUserId, requireAuth } from "../middleware/auth.js";
import * as imagesService from "../services/images.service.js";



const router = Router({mergeParams : true});
const upload = multer({
    storage: multer.memoryStorage(),
    limits : {fileSize : 5 * 1024 * 1024},
    fileFilter :(_req , file , cb) =>{
        if
        (file.mimetype.startsWith("image/")) cb(null , true);
        else 
            cb(new Error("Only image files are allowed"));
    },
});

router.use(requireAuth);

router.get("/",async (req , res , next) =>{
    try{
        const noteId = (req.params as Record<string , string | undefined>).noteId;
        if(!noteId){
            return res.status(400).json({
                error : "Note ID is required"
            });
        }
        const images = await imagesService.listIamges(
            getUserId(req),
            noteId!
        );
        res.json({
            images
        });
    }catch(error){
        next(error);
    }
});

router.post("/" , upload.single("image") , async(req , res , next) => {
    try{
        if(!req.file){
            return res.status(400).json({
                error : "No image file provided"
            });
        }
        const noteId = (req.params as Record<string , string | undefined>).noteId;
        if(!noteId){
            return res.status(400).json({
                error: "Note ID is required"
            });
        }
        const image = await imagesService.uploadImage(
            getUserId(req),
            noteId!,
            {
                buffer: req.file.buffer,
                originalName: req.file.originalname
            }
        );
        res.status(201).json({image});
    }catch(error){
        next(error)
    }
});

router.delete("/:imageId" , async (req , res , next) =>{
    try{
        const noteId = (req.params as Record<string , string | undefined>).noteId;
        const imageId = (req.params as Record<string , string | undefined>).imageId;

        if(!noteId){
            return res.status(400).json({
                error: "Note ID is required"
            });
        }

        if(!imageId){
            return res.status(400).json({
                error: "Image ID is required"
            });
        }

        await imagesService.deleteImage(
            getUserId(req),
            noteId,
            imageId
        );
        res.json({
            ok : true
        });
    }catch(error){
        next(error)
    }
});
export default router;
