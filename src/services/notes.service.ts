import type pg from "pg";
import  { withUserContext } from "../db/pool.js";
import { ForbiddenError, NotFoundError } from "../utils/errors.js";
import {getIO} from "../socket/index.js";

export type Note = {
    owner_id : string;
    id : string ;
    title : string ;
    content : string ;
    color : string ;
    is_pinned : boolean ;
    created_at : string ;
    updated_at : string ;
    owner_name : string ;
    owner_email : string ;
    role? : "owner" | "viewer";
};

async function getNoteRow(client : pg.PoolClient , noteId : string) : Promise<Note | null> {
    const result = await client.query(
        `SELECT n.* , u.email AS owner_email , u.display_name AS owner_name
        FROM notes n
        JOIN users u on u.id = n.owner_id WHERE n.id = $1`,[noteId]
    );
    return result.rows[0] ?? null;
}

export async function listNotes(userId : string , query : string , section : "mine" | "shared" | "pinned" | "all") {
    return withUserContext(userId , async(client) =>{
        const params : unknown[] = [userId];
        let where = "1=1";

        if(section === "mine") {
            where = "n.owner_id = $1";
        }else if(section === "shared"){
            where = `EXISTS (
            SELECT 1 FROM note_shares ns
            WHERE ns.note_id = n.id AND ns.shared_with_user_id = $1)
            AND n.owner_id != $1`;
        } else if (section === "pinned") {
            where = "n.owner_id = $1 AND n.is_pinned = true";
        } else {
            where = `(
            n.owner_id = $1
            OR EXISTS (
            SELECT 1 FROM note_shares ns
            WHERE ns.note_id = n.id AND ns.shared_with_user_id = $1)
            )`;
        }
        if(query.trim()){
            params.push(query.trim());
            const idx = params.length;
            where += ` AND (
            n.title ILIKE '%' ||$${idx} || '%'
            OR n.content ILIKE '%' || $${idx} || '%'
            OR u.email ILIKE '%' ||$${idx} || '%'
            OR u.display_name ILIKE '%' || $${idx} || '%')`;
        }
        const result = await client.query(
            `SELECT n.* , u.email AS owner_email , u.display_name AS owner_name,
            CASE WHEN n.owner_id = $1 THEN 'owner' ELSE 'viewer' END AS role FROM notes n
            JOIN users u ON u.id = n.owner_id WHERE ${where}
            ORDER BY n.is_pinned DESC , n.updated_at DESC`,params
        );
        return result.rows;
    });
}

export async function getNote(userId :string , noteId : string){
    return withUserContext(userId , async(client) =>{
        const note = await getNoteRow(client , noteId);
        if(!note)
            throw new NotFoundError("Note not found");

        const role = note.owner_id === userId ? "owner" : "viewer";
        return {...note , role};
    });
}

export async function createNote (userId : string , data : {title ?: string , content ?: string , color ?: string}){
    return withUserContext(userId , async(client) =>{
        const result = await client.query(
            `INSERT INTO notes (owner_id , title , content , color)
            VALUES ($1 , $2 , $3 ,$4)
            RETURNING *`,[userId,
                data.title ?? "",
                data.content ?? "",
                data.color ?? "default",
            ]
        );
        return{...result.rows[0] , role: "owner" as const};
    });
}

export async function updateNote(userId : string , noteId : string , data : {
    title ?: string;
    content ?: string;
    color ?: string;
    is_pinned ?: boolean;
}){
    return withUserContext(userId , async (client) =>{
        const existing = await getNoteRow(client , noteId);
        if (!existing)
            throw new NotFoundError("Note not found");
        if(existing.owner_id !== userId){
            throw new ForbiddenError("Only the owner can edit this note");
        }

        const fields : string[] = [];
        const values : unknown[] = [];
        let i = 1;

        if(data.title !== undefined){
            fields.push(`title = $${i++}`);
            values.push(data.title);
        }

        if(data.content !== undefined){
            fields.push(`content = $${i++}`);
            values.push(data.content);
        }

        if(data.color !== undefined){
            fields.push(`color = $${i++}`);
            values.push(data.color);
        }

        if(data.is_pinned !== undefined){
            fields.push(`is_pinned = $${i++}`);
            values.push(data.is_pinned);
        }

        if(fields.length === 0)
            return {...existing , role : "owner" as const};

        fields.push(`updated_at = now()`);
        values.push(noteId);

        const result = await client.query(
            `UPDATE notes SET ${fields.join(",")} WHERE id = $${i} RETURNING *`,
            values
        );

        const updated = {...result.rows[0] , role: "owner" as const};
        try{
            getIO().to(`note:${noteId}`).emit("note:updated" , updated);
        }catch{}
        return updated;
    });
}

export async function deleteNote(userId : string , noteId : string){
    return withUserContext(userId , async(client) =>{
        const existing = await getNoteRow(client , noteId);
        if(!existing)
            throw new ForbiddenError("Only the owner can delete the note");
        if (existing.owner_id !== userId)
            throw new ForbiddenError("Only the owner can delete the note");

        await client.query(
            "DELETE FROM notes WHERE id = $1" , [noteId]
        );

        try{
            getIO().to(`note: ${noteId}`).emit("note:deleted" , {id : noteId});
        }catch{}
    });
}

export async function canViewNote(userId : string , noteId : string) : Promise<boolean> {
    try{
        await getNote(userId , noteId);
        return true;
    }catch{
        return false;
    }
}