import { createServer } from "http";
import * as fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { register, login, getUsers, getCars, addCar, buyCar, updateProfile, sseHandler, updateCar, deleteCar, deleteUser, fundUser, } from "./routes.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, "../frontend");
const server = createServer((req, res) => {
    // api
    const pathname = req.url?.split("?")[0] || "/";
    switch (true) {
        case pathname === "/register" && req.method === "POST":
            register(req, res);
            break;
        case pathname === "/login" && req.method === "POST":
            login(req, res);
            break;
        case pathname === "/users" && req.method === "GET":
            getUsers(req, res);
            break;
        case pathname === "/cars" && req.method === "GET":
            getCars(req, res);
            break;
        case pathname === "/cars" && req.method === "POST":
            addCar(req, res);
            break;
        case pathname.startsWith("/cars/") &&
            pathname.endsWith("/buy") &&
            req.method === "POST":
            buyCar(req, res);
            break;
        case req.method === "POST" &&
            Boolean(pathname.match(/^\/users\/[^\/]+\/fund$/)):
            fundUser(req, res);
            break;
        case pathname.startsWith("/users/") && req.method === "PUT":
            updateProfile(req, res);
            break;
        case pathname === "/sse" && req.method === "GET":
            sseHandler(req, res);
            break;
        case pathname.startsWith("/cars/") && req.method === "PUT":
            updateCar(req, res);
            break;
        case pathname.startsWith("/cars/") && req.method === "DELETE":
            deleteCar(req, res);
            break;
        case pathname.startsWith("/users/") && req.method === "DELETE":
            deleteUser(req, res);
            break;
        default:
            // pliki statyczne
            let filePath = path.join(FRONTEND_DIR, "index.html");
            if (pathname && pathname !== "/") {
                const cleanUrl = pathname.startsWith("/")
                    ? pathname.slice(1)
                    : pathname;
                filePath = path.join(FRONTEND_DIR, cleanUrl);
            }
            if (fs.existsSync(filePath)) {
                if (filePath.endsWith(".css"))
                    res.setHeader("Content-Type", "text/css");
                else if (filePath.endsWith(".js"))
                    res.setHeader("Content-Type", "application/javascript");
                else
                    res.setHeader("Content-Type", "text/html");
                fs.createReadStream(filePath).pipe(res);
            }
            else {
                res.statusCode = 404;
                res.end("Nie znaleziono pliku");
            }
            break;
    }
});
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
