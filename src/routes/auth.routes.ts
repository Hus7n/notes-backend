import { Router } from "express";
import { validateBody } from "../middleware/validate.js";
import { loginSchema, signupSchema } from "../validators/schemas.js";
import * as authServices from "../services/auth.service.js";
import { getUserId, requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/signup",validateBody(signupSchema) , async (req , res , next) =>{
    try{
        const {email , password , displayName } = req.body;
        const user = await authServices.signup(email , password , displayName);
        const session = await authServices.login(email , password);

        res.cookie(
            authServices.REFRESH_COOKIE,
            session.refreshToken,
            authServices.getRefreshCookieOption()
        );

        res.status(201).json({
            accessToken : session.accessToken,
            user : session.user,
        });
    }catch (error) {
        next(error);
    }
});

router.post("/login",validateBody(loginSchema),async (req , res , next) =>{
    try{
        const {email , password} = req.body;
        const session = await authServices.login(email , password);

        res.cookie(
            authServices.REFRESH_COOKIE,
            session.refreshToken,
            authServices.getRefreshCookieOption()
        );

        res.json({
            accessToken : session.accessToken,
            user : session.user,
        });
    }catch(error){
        next(error)
    }
});

router.post("/logout",async (req , res , next) =>{
    try{
        const refreshToken = req.cookies?.[authServices.REFRESH_COOKIE];
        await authServices.logout(refreshToken);

        res.clearCookie(authServices.REFRESH_COOKIE);
        res.json({
            ok : true
        });
    } catch(error){
        next(error);
    }
});

router.post("/refresh" , async ( req , res , next) =>{
    try{
        const refreshToken = req.cookies?.[authServices.REFRESH_COOKIE];
        if(!refreshToken){
            return res.status(401).json({
                error:"No refresh token"
            })
        }

        const session = await authServices.refreshSession(refreshToken);
        res.json({
            accessToken : session.accessToken,
            user : session.user,
        });
    } catch(error) {
        next (error);
    }
});

router.post("/me",requireAuth , async (req , res , next ) =>{
    try{
        const user = await authServices.getMe(getUserId(req));
        res.json({
            user
        });
    } catch (error){
        next (error)
    }
});

export default router;

