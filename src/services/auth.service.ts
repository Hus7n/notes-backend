import { AppError } from "../utils/errors.js";
import { hashPassword , hashToken , comparePassword  } from "../utils/hash.js";
import { signAccessToken , signRefreshToken , verifyRefreshToken } from "../utils/jwt.js";
import { pool } from "../db/pool.js";

const REFRESH_COOKIE = "refreshToken";

export function getRefreshCookieOption(){
    return {
        httpOnly : true,
        secure : process.env.NODE_ENV === "production",
        sameSite : process.env.NODE_ENV === "production" ? ("none" as const) : ("lax" as const),
        maxAge : 7 * 24 * 60 * 60 * 1000,
        path : "/",
    };
}

export {REFRESH_COOKIE};

export async function signup(email : string,
                             password : string,
                             displayName ?: string
){
    const existing = await pool.query("SELECT id from users WHERE email = $1",[email.toLowerCase(),]);
    if(existing.rows.length > 0){
        throw new AppError(409 , "Email already registered")
    }


    const passwordHash = await hashPassword(password);
    const result = await pool.query(
        `INSERT INTO users (email , password_hash , display_name) VALUES ($1 , $2 , $3)
        RETURNING id , email , display_name , created_at`,
        [email.toLowerCase() , passwordHash , displayName ?? null]
    );
    return result.rows[0];
}

export async function login(email : string , password : string){
    const result = await pool.query(
        "SELECT id , email , display_name , password_hash FROM users WHERE email = $1",[email.toLowerCase()]
    );

    const user = result.rows[0];
    if(!user) throw new AppError(401,"Invalid email or password");

    const valid = await comparePassword(password , user.password_hash);
    if(!valid) throw new AppError(401 , "Invalid email or password");

    const accessToken =signAccessToken({userId : user.id , email : user.email});
    const refreshToken = signRefreshToken(user.id);

    await pool.query(
        `INSERT INTO refresh_tokens (user_id , token_hash , expires_at)
        VALUES($1 , $2 , now() + interval '7 days')`,
        [user.id , hashToken(refreshToken)]
    );

    return{
        accessToken,
        refreshToken,
        user :{
            id : user.id,
            email : user.email,
            displayName : user.display_name,
        },
    };
}

export async function refreshSession(refreshToken :string) {
    let payload : {userId : string};
    try{
        payload = verifyRefreshToken(refreshToken);
    }catch{
        throw new AppError(401 , "Invalid refresh token")
    }

    const tokenHash = hashToken(refreshToken);
    const result = await pool.query(
        `SELECT rt.id , u.id AS user_id , u.email , u.display_name FROM refresh_tokens rt
        JOIN users u ON u.id = rt.user_id
        WHERE rt.token_hash = $1 AND rt.user_id = $2 AND rt.expires_at > now()`,[tokenHash , payload.userId]
    );

    if(result.rows.length === 0){
        throw new AppError(401 , "Refresh token expired ")
    }

    const row = result.rows[0];
    const accessToken = signAccessToken({
        userId : row.user_id,
        email : row.email,
    });

    return{
        accessToken,
        user:{
            id : row.user_id,
            email : row.email,
            displayName : row.display_name,
        },
    };
}

export async function logout(refreshToken?: string){
    if(!refreshToken) return;
    await pool.query(
        "DELETE FROM refresh_tokens WHERE token_hash = $1",[hashToken(refreshToken)]
    );
}

export async function getMe(userId : string){
    const result = await pool.query(
        "SELECT id , email , display_name , created_at FROM users WHERE id = $1",[userId]
    );

    if(result.rows.length === 0) throw new AppError(404,"User not found");
    const user = result.rows[0];
    return{
        id:user.id,
        email : user.email,
        displayName : user.display_name,
        createdAt :  user.created_at,
    };
}