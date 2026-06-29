function required (name:string):string{
const value = process.env[name];
if(!value) throw new Error(`Missing enviornment variable:${name}`);
return value;
}

export const env={
    port:parseInt(process.env.PORT ?? "4000",10),
    nodeEnv:process.env.NODE_ENV ?? "development",
    databaseurl:required("DATABASE_URL"),
    jwtAccessSecret:required("JWT_ACCESS_SECRET"),
    jwtRefreshSecret:required("JWT_REFRESH_SECRET"),
    corsOrigin:process.env.CORS_ORIGIN ?? "https://localhost:3000",
    blobToken:process.env.BLOB_READ_WRITE_TOKEN ?? "",
    uploadDir:process.env.UPLOAD_DIR ?? "./uploads",
    isProd:process.env.NODE_ENV === "production", 
};