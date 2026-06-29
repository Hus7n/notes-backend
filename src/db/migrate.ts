import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function migarate(){
    const sqlPath = path.join(__dirname,"../../migrations/001_init.sql");
    const sql = fs.readFileSync(sqlPath,"utf-8");

    await pool.query(sql);
    console.log("migration successfully");
    await pool.end();
}

migarate().catch((err)=>{
    console.error("Migration failed",err);
    process.exit(1);
});