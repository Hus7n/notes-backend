import type { AccessPayload } from "../utils/jwt.ts";

declare global{
    namespace Express {
        interface Request {
            user? : AccessPayload
        }
    }
}

export{};