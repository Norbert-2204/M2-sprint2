// DB INTERACTION
import * as fs from "fs";
import path from "path";
const DB_DIR = path.join(process.cwd(), "db");
export function readJSON(fileName) {
    const filePath = path.join(DB_DIR, fileName);
    if (!fs.existsSync(filePath))
        fs.writeFileSync(filePath, JSON.stringify([]));
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
}
export function writeJSON(fileName, data) {
    const filePath = path.join(DB_DIR, fileName);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}
