import jwt from "jsonwebtoken";
import {env} from "../config/env.js";

export type AccessPayload = {
    userId : string;
    email : string;
};

export function signAccessToken(payload:AccessPayload) : string{
return jwt.sign(payload,env.jwtAccessSecret , {expiresIn : "15m"});
};

export function verifyAccessToken(token : string) : AccessPayload{
    return jwt.verify(token,env.jwtAccessSecret) as AccessPayload;
};

export function signRefreshToken(userId : string) : string {
    return jwt.sign({userId},env.jwtRefreshSecret,{expiresIn:"7d"});
};

export function verifyRefreshToken(token : string) : {userId : string} {
    return jwt.verify(token , env.jwtRefreshSecret) as {userId : string};
};