import { writeJSON, readJSON } from "./db.js";
import jwt from "jsonwebtoken";
import crypto from "crypto";
const SECRET = "klucz_jwt";
const sseClients = new Set();
function broadcastSSE(eventObj) {
    const data = JSON.stringify(eventObj);
    for (const res of sseClients) {
        try {
            res.write(`data: ${data}\n\n`);
        }
        catch {
            sseClients.delete(res);
        }
    }
}
export function sseHandler(req, res) {
    if (req.method !== "GET") {
        res.statusCode = 405;
        return res.end();
    }
    res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
    });
    res.write(`data: ${JSON.stringify({ event: "connected" })}\n\n`);
    sseClients.add(res);
    req.on("close", () => {
        sseClients.delete(res);
    });
}
// routes
export function getUsers(req, res) {
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const users = readJSON("users.json");
    res.setHeader("Content-Type", "application/json");
    if (currentUser.role === "admin") {
        res.end(JSON.stringify(users));
    }
    else {
        const user = users.find((u) => u.id === currentUser.id);
        res.end(JSON.stringify(user));
    }
}
export function getCars(req, res) {
    const cars = readJSON("cars.json");
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(cars));
}
export function register(req, res) {
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
        try {
            const { username, password } = JSON.parse(body);
            const users = readJSON("users.json");
            if (users.find((u) => u.username === username)) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: "Nazwa użytkownika zajęta" }));
                return;
            }
            const newUser = {
                id: crypto.randomUUID(),
                username: username,
                password: password,
                role: "user",
                balance: 0,
            };
            users.push(newUser);
            writeJSON("users.json", users);
            res.setHeader("Content-Type", "application/json");
            res.statusCode = 201;
            res.end(JSON.stringify({ ok: true, user: newUser }));
        }
        catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "Niepoprawny request" }));
        }
    });
}
export function login(req, res) {
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
        try {
            const { username, password } = JSON.parse(body);
            const users = readJSON("users.json");
            const user = users.find((u) => u.username === username && u.password === password);
            if (!user) {
                res.statusCode = 401;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify({ error: "Niepoprawne dane" }));
                return;
            }
            const token = jwt.sign({ id: user.id, role: user.role, username: user.username }, SECRET);
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: true, user, token }));
        }
        catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Niepoprawny request" }));
        }
    });
}
export function addCar(req, res) {
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
        try {
            const { model, price } = JSON.parse(body);
            const cars = readJSON("cars.json");
            const existingId = cars.map((car) => Number(car.id));
            let newId = 1;
            while (existingId.includes(newId)) {
                newId++;
            }
            const newCar = {
                id: newId.toString(),
                model: model,
                price: price,
                ownerId: "",
            };
            cars.push(newCar);
            writeJSON("cars.json", cars);
            res.setHeader("Content-Type", "application/json");
            res.statusCode = 201;
            res.end(JSON.stringify({ ok: true, car: newCar }));
        }
        catch (err) {
            console.log("bład w car", err);
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Niepoprawny request" }));
        }
    });
}
export function buyCar(req, res) {
    if (!req.url) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak URL" }));
    }
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const parts = req.url.split("/");
    const carId = parts[2];
    const users = readJSON("users.json");
    const cars = readJSON("cars.json");
    const user = users.find((u) => u.id === currentUser.id);
    const car = cars.find((c) => c.id === carId);
    if (!user) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie znaleziono użytkownika" }));
    }
    if (!car) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie znaleziono samochodu" }));
    }
    if (user.balance < car.price) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak wystarczających środków" }));
    }
    if (car.ownerId && car.ownerId.trim() !== "") {
        res.statusCode = 400;
        res.setHeader("Content-type", "application/json");
        return res.end(JSON.stringify({ error: "Auto ma już właściciela" }));
    }
    user.balance -= car.price;
    car.ownerId = user.username;
    writeJSON("users.json", users);
    writeJSON("cars.json", cars);
    broadcastSSE({
        event: "buy",
        carId: car.id,
        buyerId: user.id,
        buyerUsername: user.username,
    });
    res.setHeader("Content-Type", "application/json");
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, user, car }));
}
export function updateProfile(req, res) {
    if (!req.url) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak URL" }));
    }
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const parts = req.url.split("/");
    const userIdFromUrl = parts[2];
    if (currentUser.role !== "admin" && userIdFromUrl !== currentUser.id) {
        res.statusCode = 403;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie możesz edytować cudzego profilu" }));
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
        try {
            const { username, password } = JSON.parse(body);
            const users = readJSON("users.json");
            const user = users.find((u) => u.id === userIdFromUrl);
            if (!user) {
                res.statusCode = 400;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Nie znaleziono użytkownika" }));
            }
            const oldUsername = user.username;
            if (username)
                user.username = username;
            if (password)
                user.password = password;
            if (username && oldUsername !== username) {
                const cars = readJSON("cars.json");
                cars.forEach((car) => {
                    if (car.ownerId === oldUsername) {
                        car.ownerId = username;
                    }
                });
                writeJSON("cars.json", cars);
            }
            writeJSON("users.json", users);
            const newToken = jwt.sign({ id: user.id, role: user.role, username: user.username }, SECRET);
            res.setHeader("Content-Type", "application/json");
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, user, token: newToken }));
        }
        catch {
            res.setHeader("Content-Type", "application/json");
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "Niepoprawny request" }));
        }
    });
}
export function updateCar(req, res) {
    if (!req.url) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak URL" }));
    }
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const parts = req.url.split("/");
    const carId = parts[2];
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
        try {
            const { model, price, ownerId } = JSON.parse(body || "{}");
            const cars = readJSON("cars.json");
            const car = cars.find((c) => c.id === carId);
            if (!car) {
                res.statusCode = 404;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Nie znaleziono samochodu" }));
            }
            if (currentUser.role !== "admin" &&
                car.ownerId !== currentUser.username) {
                res.statusCode = 403;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Brak uprawnień do edycji tego samochodu" }));
            }
            if (model !== undefined)
                car.model = model;
            if (price !== undefined)
                car.price = Number(price);
            if (ownerId !== undefined) {
                if (currentUser.role !== "admin") {
                    res.statusCode = 403;
                    res.setHeader("Content-Type", "application/json");
                    return res.end(JSON.stringify({ error: "Tylko admin może przypisać właściciela" }));
                }
                car.ownerId = ownerId;
            }
            writeJSON("cars.json", cars);
            res.setHeader("Content-Type", "application/json");
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, car }));
        }
        catch (err) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Niepoprawny request" }));
        }
    });
}
export function deleteCar(req, res) {
    if (!req.url) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak URL" }));
    }
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const parts = req.url.split("/");
    const carId = parts[2];
    const cars = readJSON("cars.json");
    const idx = cars.findIndex((c) => c.id === carId);
    if (idx === -1) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie znaleziono samochodu" }));
    }
    const car = cars[idx];
    if (currentUser.role !== "admin" && car.ownerId !== currentUser.username) {
        res.statusCode = 403;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak uprawnień do usunięcia tego samochodu" }));
    }
    cars.splice(idx, 1);
    writeJSON("cars.json", cars);
    res.setHeader("Content-Type", "application/json");
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true }));
}
export function deleteUser(req, res) {
    if (!req.url) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak URL" }));
    }
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const parts = req.url.split("/");
    const userId = parts[2];
    if (currentUser.role !== "admin" && currentUser.id !== userId) {
        res.statusCode = 403;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak uprawnień do usunięcia tego użytkownika" }));
    }
    const users = readJSON("users.json");
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie znaleziono użytkownika" }));
    }
    const cars = readJSON("cars.json");
    const userToDelete = users[idx];
    for (const car of cars) {
        if (car.ownerId === userToDelete.username) {
            car.ownerId = "";
        }
    }
    writeJSON("cars.json", cars);
    users.splice(idx, 1);
    writeJSON("users.json", users);
    res.setHeader("Content-Type", "application/json");
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true }));
}
export function fundUser(req, res) {
    if (!req.url) {
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Brak URL" }));
    }
    const currentUser = verifyToken(req);
    if (!currentUser) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ error: "Nie jesteś zalogowany" }));
    }
    const parts = req.url.split("/");
    const userId = parts[2];
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
        try {
            const { amount } = JSON.parse(body);
            if (typeof amount !== "number" || amount <= 0) {
                res.statusCode = 400;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Niepoprawna kwota" }));
            }
            const users = readJSON("users.json");
            const user = users.find((u) => u.id === userId);
            if (!user) {
                res.statusCode = 404;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Nie znaleziono użytkownika" }));
            }
            if (currentUser.role !== "admin" && currentUser.id !== userId) {
                res.statusCode = 403;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Brak uprawnień" }));
            }
            user.balance += amount;
            writeJSON("users.json", users);
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ ok: true, user }));
        }
        catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Niepoprawny request" }));
        }
    });
}
function verifyToken(req) {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer "))
        return null;
    const token = authHeader.split(" ")[1];
    try {
        return jwt.verify(token, SECRET);
    }
    catch {
        return null;
    }
}
