const http = require("http");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = __dirname;
const WEB_DIR = path.join(ROOT_DIR, "web");
const SOLVER_EXE = path.join(ROOT_DIR, "rubiks_cube_solver.exe");
const FALLBACK_EXE = path.join(ROOT_DIR, "build", "rubiks_cube_solver.exe");

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png"
};

function getSolverBinary() {
    if (fs.existsSync(SOLVER_EXE)) return SOLVER_EXE;
    if (fs.existsSync(FALLBACK_EXE)) return FALLBACK_EXE;
    return null;
}

function sendJson(res, statusCode, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body)
    });
    res.end(body);
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let data = "";
        req.on("data", (chunk) => {
            data += chunk;
            if (data.length > 64 * 1024) {
                reject(new Error("Request body too large"));
                req.destroy();
            }
        });
        req.on("end", () => {
            try {
                resolve(data ? JSON.parse(data) : {});
            } catch (err) {
                reject(new Error("Invalid JSON body"));
            }
        });
        req.on("error", reject);
    });
}

function runSolver(args) {
    return new Promise((resolve) => {
        const binary = getSolverBinary();
        if (!binary) {
            resolve({ ok: false, error: "Solver executable not found. Build rubiks_cube_solver.exe first." });
            return;
        }

        const env = { ...process.env };
        if (binary === FALLBACK_EXE) {
            env.PATH = `C:\\msys64\\ucrt64\\bin;${env.PATH || ""}`;
        } else {
            env.PATH = `C:\\Program Files\\JetBrains\\CLion 2026.3.1\\bin\\mingw\\bin;${env.PATH || ""}`;
        }

        execFile(binary, args, { cwd: ROOT_DIR, env, timeout: 30000 }, (err, stdout, stderr) => {
            const output = (stdout || "").trim();
            if (output) {
                try {
                    const parsed = JSON.parse(output);
                    resolve(parsed);
                    return;
                } catch (_) {
                    // Fall through to error handling below.
                }
            }
            if (err) {
                resolve({ ok: false, error: (stderr || err.message || "Solver failed").trim() });
                return;
            }
            resolve({ ok: false, error: "Unexpected empty response from solver" });
        });
    });
}

const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (req.method === "GET" && urlPath === "/api/health") {
        sendJson(res, 200, { ok: true, solverReady: Boolean(getSolverBinary()) });
        return;
    }

    if (req.method === "POST" && urlPath === "/api/solve") {
        try {
            const body = await readJsonBody(req);
            let args = null;

            if (typeof body.colors === "string" && body.colors.trim().length > 0) {
                args = ["--solve-colors", body.colors.trim()];
            } else if (typeof body.moves === "string") {
                args = ["--solve-moves", body.moves.trim()];
            } else {
                sendJson(res, 400, { ok: false, error: "Provide either 'colors' (54-char state) or 'moves' string." });
                return;
            }

            const result = await runSolver(args);
            sendJson(res, result.ok ? 200 : 400, result);
        } catch (err) {
            sendJson(res, 400, { ok: false, error: err.message });
        }
        return;
    }

    // Static file serving from ./web
    const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
    const safePath = path.normalize(path.join(WEB_DIR, relPath));
    if (!safePath.startsWith(WEB_DIR)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
    }

    fs.readFile(safePath, (err, content) => {
        if (err) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            res.end("Not found");
            return;
        }
        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
        res.end(content);
    });
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`Rubik's Cube Solver UI running at http://127.0.0.1:${PORT}`);
});
