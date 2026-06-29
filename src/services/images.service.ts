import { withUserContext } from "../db/pool.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import { env } from "../config/env.js";
import fs from "fs/promises";
import {put , del} from "@vercel/blob";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import sharp from "sharp";

export async function listImages(userId : string , noteId : string) {
    return withUserContext(userId , async (client) =>{
        const result = await client.query(
            `SELECT  * FROM note_images WHERE note_id = $1 ORDER BY sort_order , created_at`,
            [noteId]
        );
        return result.rows;
    });
}

async function requireOwner (client : import ( "pg" ).PoolClient , noteId : string , userId : string ){
    const noteResult = await client.query(
        "SELECT owner_id FROM notes WHERE id = $1",[noteId]
    );
    const note = noteResult.rows[0];
    if(!note)
        throw new NotFoundError("Note not found");
    if(note.owner_id !== userId){
        throw new ForbiddenError("only the owner can manage images")
    }
    return note;
}

async function uploadBuffer(
    ownerId : string,
    noteId : string,
    imageId : string,
    buffer : Buffer 
) : Promise<string> {
    const key = `notes-images/${ownerId}/${noteId}/${imageId}.webp`;

    if(env.blobToken){
        const blob = await put(key,buffer,{
            access:"public",
            token : env.blobToken,
            contentType : "image/webp",
        });
        return blob.url;
    }

    const dir = path.join(env.uploadDir , ownerId , noteId);
    await fs.mkdir(dir,{
        recursive : true
    });
    const filePath = path.join(dir,`${imageId}.webp`);
    await fs.writeFile(filePath, buffer);
    return `/uploads/${ownerId}/${noteId}/${imageId}.webp`;
}

async function deleteBlobUrl(blobUrl : string){
    if(env.blobToken && blobUrl.startsWith("http")){
        await del (blobUrl , {token :env.blobToken});
        return;
    }

    if(blobUrl.startsWith("/uploads/")) {
        const relative = blobUrl.replace("/uploads","");
        const filePath = path.join(env.uploadDir , relative);
        await fs.unlink(filePath).catch(() => undefined);
    }
}

export async function uploadImage( userId: string , noteId : string , file : {buffer : Buffer , originalName : string}) {
    return withUserContext(userId , async (client) =>{
        const note = await requireOwner(client , noteId , userId);
        const imageId = uuidv4();
        const buffer = await sharp(file.buffer)
        .resize(1600 , 1600 , {fit : "inside" , withoutEnlargement : true})
        .webp({quality : 80})
        .toBuffer();

        const blobUrl = await uploadBuffer(note.owner_id , noteId , imageId , buffer);
        const countResult = await client.query(
            "SELECT COUNT(*)::int AS count FROM note_images WHERE note_id =$1",[noteId]
        );

        const result = await client.query(
            `INSERT INTO note_images (id , note_id , blob_url , file_name , mime_type , size_bytes , sort_order)
            VALUES ($1 , $2 , $3, $4 , $5 , $6 , $7) RETURNING *`,
            [   imageId,
                noteId,
                blobUrl,
                file.originalName,
                "image/webp",
                buffer.length,
                Number(countResult.rows[0].count),
            ]
        );
        return result.rows[0];
    });
}

export async function deleteImage (userId: string , noteId : string , imageId : string) {
    return withUserContext(userId , async (client) =>{
        await requireOwner(client ,  noteId , userId);

        const result = await client.query(
            `SELECT blob_url FROM note_images WHERE id = $1 AND note_id = $2`,[imageId ,noteId]
        );

        const image = result.rows[0];
        if(!image)
            throw new NotFoundError("Image not found");

        await client.query(
            "DELETE FROM note_images WHERE id = $1 AND note_id = $2",[imageId , noteId]
        );
        await deleteBlobUrl(image.blob_url);
    });
}