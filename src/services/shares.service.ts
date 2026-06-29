import  { withUserContext  } from "../db/pool.js"
import { AppError, ForbiddenError, NotFoundError } from "../utils/errors.js";

export async function shareNote(userId : string , noteId : string , recipientEmail : string){
    return withUserContext(userId , async(client) =>{
        const noteResult = await client.query(
            "SELECT owner_id FROM notes WHERE id = $1",[noteId]
        );

        const note = noteResult.rows[0];
        if(!note) 
            throw new NotFoundError("Note not found");

        if(note.owner_id !== userId){
            throw new ForbiddenError("Only the owner can share this note");
        }

        const userResult = await client.query(
            "SELECt id , email , display_name FROM users WHERE email =$1",[recipientEmail.toLowerCase()]
        );
        const recipient = userResult.rows[0];
        if(!recipient){
            throw new AppError(404 , "No user found with that email");
        }
        if(recipient.id === userId){
            throw new AppError(400 , "You cannot share a note with yourself");
        }

        const shareResult = await client.query(
            `INSERT INTO note_shares (note_id , shared_with_user_id , shared_by_user_id )
            VALUES ($1 , $2 , $3)
            ON CONFLICT (note_id , shared_with_user_id) DO NOTHING
            RETURNING id , note_id ,shared_with_user_id , created_at`,[noteId , recipient.id , userId]
        );

        if(shareResult.rows.length === 0){
            throw new AppError(409 , "Note is already shared with the user");
        }

        return{
            ...shareResult.rows[0],
            shareWith:{
                id:recipient.id,
                email : recipient.email ,
                displayName : recipient.display_name,
            },
        };
    });
}

export async function listShares(userId : string , noteId : string){
    return withUserContext(userId , async(client) =>{
        const noteResult = await client.query(
            "SELECT owner_id FROM notes WHERE id = $1",[noteId]
        );
        const note = noteResult.rows[0];
        if(!note)
            throw new NotFoundError("Note not found");

        if(note.owner_id !== userId){
            throw new ForbiddenError("Only the owner can view shares");
        }

        const result = await client.query(
            `SELECT ns.id , ns.created_at , u.id AS user_id , u.email , u.display_name
            FROM note_shares ns
            JOIN users u ON u.id = ns.shared_with_user_id
            WHERE ns.note_id = $1
            ORDER BY ns.created_at DESC`,[noteId]
        );

        return result.rows.map((row) => ({
            id : row.id,
            createdAt : row.created_at,
            user:{
                id : row.user_id ,
                email : row.email ,
                displayName : row.display_name,
            },
        }));
    });
}

export async function revokeShare(userId : string , noteId : string , shareId : string){
    return withUserContext(userId , async (client) => {
        const noteResult = await client.query(
            "SELECT owner_id FROM notes WHERE id = $1",[noteId]
        );

        const note = noteResult.rows[0];
        if(!note)
            throw new NotFoundError("Note not found");

        if(note.owner_id !== userId){
            throw new ForbiddenError("Only the owner can revoke access");
        }

        await client.query(
            "DELETE FROM note_shares WHERE id = $1 AND note_id = $2",[shareId , noteId]
        );
    });
}