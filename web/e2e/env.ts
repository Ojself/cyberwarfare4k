const server = process.env.E2E_DB_SERVER ?? "postgres://chw4k:chw4k@localhost:54329";

export const E2E_DB = "chw4k_e2e";
export const ADMIN_URL = `${server}/postgres`;
export const E2E_DATABASE_URL = `${server}/${E2E_DB}`;
export const PORT = 3200;
export const BASE_URL = `http://localhost:${PORT}`;
