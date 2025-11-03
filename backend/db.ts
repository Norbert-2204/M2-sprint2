// DB INTERACTION
import * as fs from "fs";
import path from "path";

const DB_DIR = path.join(process.cwd(), "db");

export function readJSON<T>(fileName: string): T {
  const filePath = path.join(DB_DIR, fileName);
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, JSON.stringify([]));
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export function writeJSON(fileName: string, data: unknown) {
  const filePath = path.join(DB_DIR, fileName);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}
