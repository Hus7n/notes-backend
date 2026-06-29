import "dotenv/config";
import {pool} from "./pool.js";

async function testConnection(){
    console.log("Testing database connection");
    console.log("DATABASE_URL",process.env.DATABASE_URL ?.replace(/:[^:@]+@/,":****@"));
    
    const client = await pool.connect();
    try{
        const result = await client.query("SELECT version()");
        console.log("Connected Successfully");
    }catch(error){
        console.log("Database connection failed");
        console.log(error);
    }finally{
        client.release();
        await pool.end();
    }
};

testConnection().catch((err)=>{
    console.error("Connection failed",err.message);
    process.exit(1);
});