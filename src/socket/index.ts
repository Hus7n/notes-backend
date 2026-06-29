import type { Server as Http2Server } from "http";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { canViewNote } from "../services/notes.service.js";


let io : Server | null = null;

export function setupSocket(httpServer : Http2Server){
    io = new Server(httpServer , {
        cors:{
            origin : env.corsOrigin,
            credentials : true,
        },
    });

    io.use((socket , next) =>{
        const token = socket.handshake.auth?.token as string | undefined;
        if(!token)
            return next(new Error("Unauthorized"));

        try{
            const payload = verifyAccessToken(token);
            socket.data.userId = payload.userId;
            next();
        }catch{
            next(new Error("Unauthorized"));
        }
    });

    io.on("connection" , (socket) => {
        const userId = socket.data.userId as string;

        socket.on("join:note", async(noteId: string) =>{
            if(!noteId || typeof noteId !== "string") return ;
            const allowed = await canViewNote(userId , noteId);
            
            if(allowed){
                socket.join(`note:${noteId}`);
            }
        });

        socket.on("leave : note " , (noteId : string) =>{
            socket.leave(`note :${noteId}`);
        });
    });
    return io;
}

export function getIO():Server{
    if(!io)
        throw new Error("Socket.io not initialized");
    return io;
}