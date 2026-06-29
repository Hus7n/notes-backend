import "dotenv/config"

import {createApp} from "./app.js";
import http from "http";
import { setupSocket } from "./socket/index.js";
import { env } from "./config/env.js";


const app = createApp();
const server = http.createServer(app);

setupSocket(server);

server.listen(env.port , () => {
    console.log(`Notes API running on https://localhost:${env.port}`);
})