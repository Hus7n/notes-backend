import express from "express";
import cors from "cors"
import {env} from "./config/env.js";
import cookieParser from "cookie-parser";
import path from "path";
import authRoutes from "./routes/auth.routes.js";
import notesRoutes from "./routes/notes.routes.js";
import sharesRoutes from "./routes/shares.routes.js";
import imagesRoutes from "./routes/images.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";


export function createApp(){
    const app = express();

    app.use(
        cors({
            origin : env.corsOrigin,
            credentials : true,
        })
    );

    app.use(express.json({
        limit : "2mb"
    }));

    app.use(cookieParser());
    
    app.use("/uploads" , express.static(path.resolve(env.uploadDir)));

    app.get("/health" , (req , res) =>{
        res.json({
            status : "ok" ,
            timestamp : new Date().toISOString() 
        });
    });

    app.use("/api/auth" , authRoutes);
    app.use("/api/notes" , notesRoutes);
    app.use("/api/notes/:noteId/shares" , sharesRoutes);
    app.use("/api/notes/:noteId/images" , imagesRoutes);

    app.use(errorHandler);

    return app;
}