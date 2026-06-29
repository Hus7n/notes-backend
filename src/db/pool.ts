import pg, { Result } from "pg";
import {env} from "../config/env.js";

export const pool = new pg.Pool({connectionString:env.databaseurl});

export async function withUserContext<T>(
    userID:string,
    fn:(client :pg.PoolClient) => Promise<T>
): Promise<T>{
    const client = await pool.connect();

    try{
        await client.query("BEGIN");
        await client.query("SELECT set_config('app.user.id',$1,true)",[userID]);
        const result = await fn(client);
        await client.query("COMMIT");
        return result; 
    }catch(error){
        await client.query("ROLLBACK");
        throw error;
    }finally{
        client.release();
    }
}