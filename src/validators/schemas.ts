import {email, z} from "zod";

export const signupSchema = z.object({
    email : z.string().email(),
    password : z.string().min(8,"Password must be of 8 characters"),
    displayName : z.string().min(1).max(100).optional(),
});

export const loginSchema = z.object({
    email:z.string().email(),
    password : z.string().min(8),
});

export const noteCreateSchema = z.object({
    title : z.string().max(500).optional().default(""),
    content : z.string().max(50000).optional().default(""),
    color : z.enum(["default","yellow","green","blue","pink","purple"]).optional().default("default"),
});

export const noteUpdateSchema = z.object({
    title : z.string().max(500).optional(),
    content : z.string().max(50000).optional(),
    color : z.enum(["default","yellow","green","blue","pink","purple"]).optional(),
    is_pinned : z.boolean().optional(),
});

export const shareSchema = z.object({
    email : z.string().email(),
});

export const searchSchema = z.object({
    q: z.string().max(200).optional().default(""),
    section: z.enum(["mine","shared","pinned","all"]).optional().default("all"),
});