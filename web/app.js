(() => {
    const ALL_MOVES = [
        "U", "U'", "U2",
        "L", "L'", "L2",
        "F", "F'", "F2",
        "R", "R'", "R2",
        "B", "B'", "B2",
        "D", "D'", "D2"
    ];

    const SOLVED_COLORS = ["W", "G", "R", "B", "O", "Y"]; // U, L, F, R, B, D
    const COLOR_NAMES = {
        W: "White",
        G: "Green",
        R: "Red",
        B: "Blue",
        O: "Orange",
        Y: "Yellow"
    };

    const FACE_ORDER = [
        { idx: 0, row: 1, col: 2, label: "U" },
        { idx: 1, row: 2, col: 1, label: "L" },
        { idx: 2, row: 2, col: 2, label: "F" },
        { idx: 3, row: 2, col: 3, label: "R" },
        { idx: 4, row: 2, col: 4, label: "B" },
        { idx: 5, row: 3, col: 2, label: "D" }
    ];

    const CUBIE_STEP = 70; // 68px cubie + 2px spacing
    const HALF_CUBIE = 34;

    let cubeState = createSolvedState();
    let appliedMoves = [];
    let solutionMoves = [];
    let solutionCursor = 0;
    let solutionStartState = null;
    let isAnimating = false;
    let isPlaying = false;
    let playTimer = null;
    let paintMode = false;
    let selectedColor = "W";

    // Camera orbit angles (degrees)
    let rotX = -26;
    let rotY = -36;

    // DOM elements
    const cubeScene = document.getElementById("cubeScene");
    const cubeRoot = document.getElementById("cubeRoot");
    const cubeViewport = document.getElementById("cubeViewport");
    const solvedBadge = document.getElementById("solvedBadge");
    const backendStatus = document.getElementById("backendStatus");
    const appliedMovesText = document.getElementById("appliedMovesText");
    const solutionSteps = document.getElementById("solutionSteps");
    const statMoves = document.getElementById("statMoves");
    const statTime = document.getElementById("statTime");
    const solverError = document.getElementById("solverError");
    const movePad = document.getElementById("movePad");
    const cubeNet = document.getElementById("cubeNet");
    const paletteBar = document.getElementById("paletteBar");
    const paletteSwatches = document.getElementById("paletteSwatches");
    const paintModeToggle = document.getElementById("paintModeToggle");
    const scrambleLength = document.getElementById("scrambleLength");
    const speedSlider = document.getElementById("speedSlider");

    const stepStartBtn = document.getElementById("stepStartBtn");
    const stepPrevBtn = document.getElementById("stepPrevBtn");
    const playPauseBtn = document.getElementById("playPauseBtn");
    const stepNextBtn = document.getElementById("stepNextBtn");
    const stepEndBtn = document.getElementById("stepEndBtn");

    // 3D cubie elements
    const cubies = [];

    function createSolvedState() {
        return SOLVED_COLORS.map((c) => Array.from({ length: 3 }, () => [c, c, c]));
    }

    function cloneState(state) {
        return state.map((face) => face.map((row) => row.slice()));
    }

    function serializeState(state) {
        let out = "";
        for (let f = 0; f < 6; f++) {
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 3; c++) {
                    out += state[f][r][c];
                }
            }
        }
        return out;
    }

    function isSolved(state) {
        for (let f = 0; f < 6; f++) {
            const expected = SOLVED_COLORS[f];
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 3; c++) {
                    if (state[f][r][c] !== expected) return false;
                }
            }
        }
        return true;
    }

    function rotateFaceClockwise(state, f) {
        const copy = state[f].map((row) => row.slice());
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                state[f][c][2 - r] = copy[r][c];
            }
        }
    }

    // Exact match to Model/RubiksCube3dArray.cpp
    function applyQuarterTurn(state, base) {
        if (base === "U") {
            rotateFaceClockwise(state, 0);
            const tmp = [state[4][0][2], state[4][0][1], state[4][0][0]];
            for (let i = 0; i < 3; i++) state[4][0][2 - i] = state[1][0][2 - i];
            for (let i = 0; i < 3; i++) state[1][0][2 - i] = state[2][0][2 - i];
            for (let i = 0; i < 3; i++) state[2][0][2 - i] = state[3][0][2 - i];
            for (let i = 0; i < 3; i++) state[3][0][2 - i] = tmp[i];
        } else if (base === "L") {
            rotateFaceClockwise(state, 1);
            const tmp = [state[0][0][0], state[0][1][0], state[0][2][0]];
            for (let i = 0; i < 3; i++) state[0][i][0] = state[4][2 - i][2];
            for (let i = 0; i < 3; i++) state[4][2 - i][2] = state[5][i][0];
            for (let i = 0; i < 3; i++) state[5][i][0] = state[2][i][0];
            for (let i = 0; i < 3; i++) state[2][i][0] = tmp[i];
        } else if (base === "F") {
            rotateFaceClockwise(state, 2);
            const tmp = [state[0][2][0], state[0][2][1], state[0][2][2]];
            for (let i = 0; i < 3; i++) state[0][2][i] = state[1][2 - i][2];
            for (let i = 0; i < 3; i++) state[1][2 - i][2] = state[5][0][2 - i];
            for (let i = 0; i < 3; i++) state[5][0][2 - i] = state[3][i][0];
            for (let i = 0; i < 3; i++) state[3][i][0] = tmp[i];
        } else if (base === "R") {
            rotateFaceClockwise(state, 3);
            const tmp = [state[0][2][2], state[0][1][2], state[0][0][2]];
            for (let i = 0; i < 3; i++) state[0][2 - i][2] = state[2][2 - i][2];
            for (let i = 0; i < 3; i++) state[2][2 - i][2] = state[5][2 - i][2];
            for (let i = 0; i < 3; i++) state[5][2 - i][2] = state[4][i][0];
            for (let i = 0; i < 3; i++) state[4][i][0] = tmp[i];
        } else if (base === "B") {
            rotateFaceClockwise(state, 4);
            const tmp = [state[0][0][2], state[0][0][1], state[0][0][0]];
            for (let i = 0; i < 3; i++) state[0][0][2 - i] = state[3][2 - i][2];
            for (let i = 0; i < 3; i++) state[3][2 - i][2] = state[5][2][i];
            for (let i = 0; i < 3; i++) state[5][2][i] = state[1][i][0];
            for (let i = 0; i < 3; i++) state[1][i][0] = tmp[i];
        } else if (base === "D") {
            rotateFaceClockwise(state, 5);
            const tmp = [state[2][2][0], state[2][2][1], state[2][2][2]];
            for (let i = 0; i < 3; i++) state[2][2][i] = state[1][2][i];
            for (let i = 0; i < 3; i++) state[1][2][i] = state[4][2][i];
            for (let i = 0; i < 3; i++) state[4][2][i] = state[3][2][i];
            for (let i = 0; i < 3; i++) state[3][2][i] = tmp[i];
        }
    }

    function applyMoveToState(state, move) {
        const base = move[0];
        const suffix = move.slice(1);
        const turns = suffix === "2" ? 2 : suffix === "'" ? 3 : 1;
        for (let i = 0; i < turns; i++) {
            applyQuarterTurn(state, base);
        }
    }

    function invertMove(move) {
        if (move.endsWith("2")) return move;
        if (move.endsWith("'")) return move[0];
        return `${move[0]}'`;
    }

    function updateCameraTransform() {
        cubeScene.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    }

    function buildCubies() {
        cubeRoot.innerHTML = "";
        cubies.length = 0;

        for (let x = -1; x <= 1; x++) {
            for (let y = -1; y <= 1; y++) {
                for (let z = -1; z <= 1; z++) {
                    const el = document.createElement("div");
                    el.className = "cubie";
                    el.style.transform = `translate3d(${x * CUBIE_STEP}px, ${y * CUBIE_STEP}px, ${z * CUBIE_STEP}px)`;

                    const faces = {};
                    const faceSpecs = [
                        { key: "U", tf: `rotateX(90deg) translateZ(${HALF_CUBIE}px)` },
                        { key: "D", tf: `rotateX(-90deg) translateZ(${HALF_CUBIE}px)` },
                        { key: "F", tf: `translateZ(${HALF_CUBIE}px)` },
                        { key: "B", tf: `rotateY(180deg) translateZ(${HALF_CUBIE}px)` },
                        { key: "L", tf: `rotateY(-90deg) translateZ(${HALF_CUBIE}px)` },
                        { key: "R", tf: `rotateY(90deg) translateZ(${HALF_CUBIE}px)` }
                    ];

                    for (const spec of faceSpecs) {
                        const fEl = document.createElement("div");
                        fEl.className = "cubie-face";
                        fEl.style.transform = spec.tf;
                        el.appendChild(fEl);
                        faces[spec.key] = fEl;
                    }

                    cubeRoot.appendChild(el);
                    cubies.push({ x, y, z, el, faces });
                }
            }
        }
    }

    function sync3DStickers() {
        for (const c of cubies) {
            for (const key of Object.keys(c.faces)) {
                c.faces[key].className = "cubie-face";
            }

            if (c.y === -1) {
                const color = cubeState[0][c.z + 1][c.x + 1];
                c.faces.U.classList.add(`sticker-${color}`);
            }
            if (c.x === -1) {
                const color = cubeState[1][c.y + 1][c.z + 1];
                c.faces.L.classList.add(`sticker-${color}`);
            }
            if (c.z === 1) {
                const color = cubeState[2][c.y + 1][c.x + 1];
                c.faces.F.classList.add(`sticker-${color}`);
            }
            if (c.x === 1) {
                const color = cubeState[3][c.y + 1][1 - c.z];
                c.faces.R.classList.add(`sticker-${color}`);
            }
            if (c.z === -1) {
                const color = cubeState[4][c.y + 1][1 - c.x];
                c.faces.B.classList.add(`sticker-${color}`);
            }
            if (c.y === 1) {
                const color = cubeState[5][1 - c.z][c.x + 1];
                c.faces.D.classList.add(`sticker-${color}`);
            }
        }
    }

    function getMoveAnimationSpec(move) {
        const base = move[0];
        const suffix = move.slice(1);
        const mult = suffix === "2" ? 2 : suffix === "'" ? -1 : 1;

        switch (base) {
            case "U": return { filter: (c) => c.y === -1, axis: "Y", angle: -90 * mult };
            case "D": return { filter: (c) => c.y === 1,  axis: "Y", angle: 90 * mult };
            case "R": return { filter: (c) => c.x === 1,  axis: "X", angle: 90 * mult };
            case "L": return { filter: (c) => c.x === -1, axis: "X", angle: -90 * mult };
            case "F": return { filter: (c) => c.z === 1,  axis: "Z", angle: 90 * mult };
            case "B": return { filter: (c) => c.z === -1, axis: "Z", angle: -90 * mult };
            default:  return null;
        }
    }

    function animateMove(move, durationMs = Number(speedSlider.value)) {
        return new Promise((resolve) => {
            const spec = getMoveAnimationSpec(move);
            if (!spec) {
                resolve();
                return;
            }

            isAnimating = true;
            const pivot = document.createElement("div");
            pivot.className = "turn-pivot";
            cubeRoot.appendChild(pivot);

            const affected = cubies.filter(spec.filter);
            for (const c of affected) {
                pivot.appendChild(c.el);
            }

            // Force layout flush before applying transition
            void pivot.offsetWidth;
            pivot.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 0.8, 0.36, 1)`;
            pivot.style.transform = `rotate${spec.axis}(${spec.angle}deg)`;

            let finished = false;
            const complete = () => {
                if (finished) return;
                finished = true;
                applyMoveToState(cubeState, move);
                for (const c of affected) {
                    cubeRoot.appendChild(c.el);
                }
                pivot.remove();
                syncAllUI();
                isAnimating = false;
                resolve();
            };

            pivot.addEventListener("transitionend", complete, { once: true });
            setTimeout(complete, durationMs + 50);
        });
    }

    function renderNet() {
        cubeNet.innerHTML = "";
        for (const fSpec of FACE_ORDER) {
            const faceEl = document.createElement("div");
            faceEl.className = "net-face";
            faceEl.style.gridRow = String(fSpec.row);
            faceEl.style.gridColumn = String(fSpec.col);
            faceEl.title = `${fSpec.label} face`;

            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 3; c++) {
                    const cell = document.createElement("div");
                    const clr = cubeState[fSpec.idx][r][c];
                    const isCenter = r === 1 && c === 1;
                    cell.className = `net-cell color-${clr}${isCenter ? " center" : ""}${paintMode && !isCenter ? " paintable" : ""}`;
                    if (paintMode && !isCenter) {
                        cell.addEventListener("click", () => {
                            stopPlayback();
                            clearSolution();
                            cubeState[fSpec.idx][r][c] = selectedColor;
                            appliedMoves = [];
                            syncAllUI();
                        });
                    }
                    faceEl.appendChild(cell);
                }
            }
            cubeNet.appendChild(faceEl);
        }
    }

    function syncAllUI() {
        sync3DStickers();
        renderNet();

        const solved = isSolved(cubeState);
        solvedBadge.textContent = solved ? "SOLVED" : "SCRAMBLED";
        solvedBadge.classList.toggle("scrambled", !solved);

        appliedMovesText.textContent = appliedMoves.length
            ? appliedMoves.join(" ")
            : (solved ? "None (Solved state)" : "Custom painted / scanned state");
    }

    function renderSolutionChips() {
        if (!solutionMoves.length) {
            solutionSteps.className = "solution-chips empty";
            if (isSolved(cubeState) && statMoves.textContent === "0") {
                solutionSteps.textContent = "Cube is already solved (0 moves).";
            } else {
                solutionSteps.innerHTML = "Scramble or paint the cube, then click <strong>Solve with C++ IDA*</strong>.";
            }
            updatePlaybackButtons();
            return;
        }

        solutionSteps.className = "solution-chips";
        solutionSteps.innerHTML = "";
        solutionMoves.forEach((m, idx) => {
            const chip = document.createElement("span");
            chip.className = "move-chip";
            if (idx < solutionCursor) chip.classList.add("done");
            else if (idx === solutionCursor) chip.classList.add("active");
            chip.textContent = m;
            solutionSteps.appendChild(chip);
        });
        updatePlaybackButtons();
    }

    function updatePlaybackButtons() {
        const hasSolution = solutionMoves.length > 0;
        stepStartBtn.disabled = !hasSolution || solutionCursor === 0;
        stepPrevBtn.disabled = !hasSolution || solutionCursor === 0;
        playPauseBtn.disabled = !hasSolution;
        stepNextBtn.disabled = !hasSolution || solutionCursor >= solutionMoves.length;
        stepEndBtn.disabled = !hasSolution || solutionCursor >= solutionMoves.length;
        playPauseBtn.innerHTML = isPlaying ? "&#9208; Pause" : "&#9654; Play";
    }

    function clearSolution() {
        stopPlayback();
        solutionMoves = [];
        solutionCursor = 0;
        solutionStartState = null;
        statMoves.textContent = "—";
        statTime.textContent = "—";
        solverError.classList.add("hidden");
        renderSolutionChips();
    }

    function showError(msg) {
        solverError.textContent = msg;
        solverError.classList.remove("hidden");
    }

    function stopPlayback() {
        isPlaying = false;
        if (playTimer) {
            clearTimeout(playTimer);
            playTimer = null;
        }
        updatePlaybackButtons();
    }

    async function performManualMove(move) {
        if (isAnimating) return;
        stopPlayback();
        clearSolution();
        appliedMoves.push(move);
        await animateMove(move, 220);
    }

    async function doRandomScramble() {
        if (isAnimating) return;
        clearSolution();
        const depth = Number(scrambleLength.value);
        const generated = [];
        let lastAxis = "";

        for (let i = 0; i < depth; i++) {
            let pick;
            do {
                pick = ALL_MOVES[Math.floor(Math.random() * ALL_MOVES.length)];
            } while (pick[0] === lastAxis);
            lastAxis = pick[0];
            generated.push(pick);
        }

        cubeState = createSolvedState();
        appliedMoves = generated.slice();
        for (const m of generated) {
            applyMoveToState(cubeState, m);
        }
        syncAllUI();
    }

    async function solveCurrentCube() {
        if (isAnimating) return;
        stopPlayback();
        solverError.classList.add("hidden");

        const stateStr = serializeState(cubeState);
        const solveBtn = document.getElementById("solveBtn");
        solveBtn.disabled = true;
        solveBtn.textContent = "Solving...";

        try {
            const resp = await fetch("/api/solve", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ colors: stateStr })
            });
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
                showError(data.error || "Solver failed");
                return;
            }

            solutionStartState = cloneState(cubeState);
            solutionMoves = data.solution || [];
            solutionCursor = 0;
            statMoves.textContent = String(data.moveCount);
            statTime.textContent = `${data.timeMs} ms`;
            renderSolutionChips();
        } catch (err) {
            showError(`Could not reach backend server: ${err.message}`);
        } finally {
            solveBtn.disabled = false;
            solveBtn.textContent = "Solve with C++ IDA*";
        }
    }

    async function stepForward() {
        if (isAnimating || solutionCursor >= solutionMoves.length) return;
        const move = solutionMoves[solutionCursor];
        solutionCursor++;
        renderSolutionChips();
        await animateMove(move);
    }

    async function stepBackward() {
        if (isAnimating || solutionCursor <= 0) return;
        stopPlayback();
        solutionCursor--;
        const inv = invertMove(solutionMoves[solutionCursor]);
        renderSolutionChips();
        await animateMove(inv, 220);
    }

    function jumpToStart() {
        if (isAnimating || !solutionStartState) return;
        stopPlayback();
        cubeState = cloneState(solutionStartState);
        solutionCursor = 0;
        syncAllUI();
        renderSolutionChips();
    }

    function jumpToEnd() {
        if (isAnimating || !solutionStartState) return;
        stopPlayback();
        cubeState = cloneState(solutionStartState);
        for (const m of solutionMoves) {
            applyMoveToState(cubeState, m);
        }
        solutionCursor = solutionMoves.length;
        syncAllUI();
        renderSolutionChips();
    }

    async function playLoop() {
        if (!isPlaying) return;
        if (solutionCursor >= solutionMoves.length) {
            stopPlayback();
            return;
        }
        await stepForward();
        if (isPlaying && solutionCursor < solutionMoves.length) {
            playTimer = setTimeout(playLoop, 70);
        } else {
            stopPlayback();
        }
    }

    // Build move buttons
    for (const move of ALL_MOVES) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "move-btn";
        btn.textContent = move;
        btn.addEventListener("click", () => performManualMove(move));
        movePad.appendChild(btn);
    }

    // Build paint palette
    for (const clr of SOLVED_COLORS) {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = `swatch-btn color-${clr}${clr === selectedColor ? " selected" : ""}`;
        sw.title = COLOR_NAMES[clr];
        sw.addEventListener("click", () => {
            selectedColor = clr;
            for (const child of paletteSwatches.children) child.classList.remove("selected");
            sw.classList.add("selected");
        });
        paletteSwatches.appendChild(sw);
    }

    paintModeToggle.addEventListener("change", () => {
        paintMode = paintModeToggle.checked;
        paletteBar.classList.toggle("hidden", !paintMode);
        renderNet();
    });

    // Orbit dragging on 3D stage
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    cubeViewport.addEventListener("pointerdown", (e) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        cubeViewport.setPointerCapture(e.pointerId);
    });

    cubeViewport.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        rotY += dx * 0.55;
        rotX -= dy * 0.55;
        rotX = Math.max(-85, Math.min(85, rotX));
        updateCameraTransform();
    });

    cubeViewport.addEventListener("pointerup", () => { dragging = false; });
    cubeViewport.addEventListener("pointercancel", () => { dragging = false; });

    document.getElementById("resetViewBtn").addEventListener("click", () => {
        rotX = -26;
        rotY = -36;
        updateCameraTransform();
    });

    document.getElementById("resetCubeBtn").addEventListener("click", () => {
        if (isAnimating) return;
        clearSolution();
        cubeState = createSolvedState();
        appliedMoves = [];
        syncAllUI();
    });

    document.getElementById("randomScrambleBtn").addEventListener("click", doRandomScramble);
    document.getElementById("solveBtn").addEventListener("click", solveCurrentCube);
    stepStartBtn.addEventListener("click", jumpToStart);
    stepPrevBtn.addEventListener("click", stepBackward);
    stepNextBtn.addEventListener("click", () => { stopPlayback(); stepForward(); });
    stepEndBtn.addEventListener("click", jumpToEnd);
    playPauseBtn.addEventListener("click", () => {
        if (isPlaying) {
            stopPlayback();
        } else {
            if (solutionCursor >= solutionMoves.length) jumpToStart();
            isPlaying = true;
            updatePlaybackButtons();
            playLoop();
        }
    });

    // Browser Webcam Scanner Modal
    const scannerModal = document.getElementById("scannerModal");
    const scannerVideo = document.getElementById("scannerVideo");
    const scannerOverlay = document.getElementById("scannerOverlay");
    const scannerFaceName = document.getElementById("scannerFaceName");
    const detectedFaceGrid = document.getElementById("detectedFaceGrid");
    const captureFaceBtn = document.getElementById("captureFaceBtn");
    const acceptFaceBtn = document.getElementById("acceptFaceBtn");
    const applyScannedBtn = document.getElementById("applyScannedBtn");
    const scannerStatus = document.getElementById("scannerStatus");

    const SCAN_FACE_NAMES = [
        "UP (White center)",
        "LEFT (Green center)",
        "FRONT (Red center)",
        "RIGHT (Blue center)",
        "BACK (Orange center)",
        "DOWN (Yellow center)"
    ];

    let mediaStream = null;
    let overlayRaf = null;
    let scanFaceIndex = 0;
    let scannedCube = createSolvedState();
    let currentDetectedFace = null;

    function rgbToColorChar(r, g, b) {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const delta = max - min;

        if (r > 180 && g > 180 && b > 180 && delta < 38) return "W";
        if (delta < 20) return "W";

        let h = 0;
        if (max === r) h = ((g - b) / delta) % 6;
        else if (max === g) h = (b - r) / delta + 2;
        else h = (r - g) / delta + 4;
        h = Math.round(h * 60);
        if (h < 0) h += 360;

        if (h >= 340 || h <= 14) return "R";
        if (h > 14 && h <= 42) return "O";
        if (h > 42 && h <= 78) return "Y";
        if (h >= 95 && h <= 165) return "G";
        if (h >= 190 && h <= 255) return "B";
        return "W";
    }

    function drawScannerOverlay() {
        const ctx = scannerOverlay.getContext("2d");
        const w = scannerOverlay.width;
        const h = scannerOverlay.height;
        ctx.clearRect(0, 0, w, h);

        const box = 72;
        const startX = (w - 3 * box) / 2;
        const startY = (h - 3 * box) / 2;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = 2;

        for (let i = 0; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(startX, startY + i * box);
            ctx.lineTo(startX + 3 * box, startY + i * box);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(startX + i * box, startY);
            ctx.lineTo(startX + i * box, startY + 3 * box);
            ctx.stroke();
        }
        overlayRaf = requestAnimationFrame(drawScannerOverlay);
    }

    function renderDetectedGrid(grid) {
        detectedFaceGrid.innerHTML = "";
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                const cell = document.createElement("div");
                cell.className = "detected-cell";
                if (grid) cell.classList.add(`color-${grid[r][c]}`);
                detectedFaceGrid.appendChild(cell);
            }
        }
    }

    async function openScanner() {
        scannerModal.classList.remove("hidden");
        scanFaceIndex = 0;
        scannedCube = createSolvedState();
        currentDetectedFace = null;
        acceptFaceBtn.disabled = true;
        applyScannedBtn.classList.add("hidden");
        scannerFaceName.textContent = SCAN_FACE_NAMES[0];
        scannerStatus.textContent = "Starting camera...";
        renderDetectedGrid(null);

        try {
            mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
            scannerVideo.srcObject = mediaStream;
            scannerStatus.textContent = "Hold the face inside the grid and click Capture Face.";
            drawScannerOverlay();
        } catch (err) {
            scannerStatus.textContent = `Camera unavailable: ${err.message}`;
        }
    }

    function closeScanner() {
        scannerModal.classList.add("hidden");
        if (overlayRaf) cancelAnimationFrame(overlayRaf);
        if (mediaStream) {
            for (const t of mediaStream.getTracks()) t.stop();
            mediaStream = null;
        }
    }

    captureFaceBtn.addEventListener("click", () => {
        if (!scannerVideo.videoWidth) return;
        const tmp = document.createElement("canvas");
        tmp.width = scannerOverlay.width;
        tmp.height = scannerOverlay.height;
        const ctx = tmp.getContext("2d");
        ctx.drawImage(scannerVideo, 0, 0, tmp.width, tmp.height);

        const box = 72;
        const startX = (tmp.width - 3 * box) / 2;
        const startY = (tmp.height - 3 * box) / 2;
        const grid = [];

        for (let r = 0; r < 3; r++) {
            const row = [];
            for (let c = 0; c < 3; c++) {
                const cx = Math.round(startX + c * box + box / 2);
                const cy = Math.round(startY + r * box + box / 2);
                const sample = ctx.getImageData(cx - 2, cy - 2, 5, 5).data;
                let sr = 0, sg = 0, sb = 0, n = sample.length / 4;
                for (let k = 0; k < sample.length; k += 4) {
                    sr += sample[k];
                    sg += sample[k + 1];
                    sb += sample[k + 2];
                }
                row.push(rgbToColorChar(sr / n, sg / n, sb / n));
            }
            grid.push(row);
        }

        currentDetectedFace = grid;
        renderDetectedGrid(grid);
        acceptFaceBtn.disabled = false;
        scannerStatus.textContent = "Click Accept & Next if colors look accurate, or Capture Face again.";
    });

    acceptFaceBtn.addEventListener("click", () => {
        if (!currentDetectedFace) return;
        scannedCube[scanFaceIndex] = currentDetectedFace;
        scanFaceIndex++;
        currentDetectedFace = null;
        acceptFaceBtn.disabled = true;

        if (scanFaceIndex >= 6) {
            scannerFaceName.textContent = "All 6 faces captured!";
            scannerStatus.textContent = "Click 'Load Into Solver' to load this cube.";
            applyScannedBtn.classList.remove("hidden");
        } else {
            scannerFaceName.textContent = SCAN_FACE_NAMES[scanFaceIndex];
            renderDetectedGrid(null);
            scannerStatus.textContent = `Captured ${scanFaceIndex}/6 faces.`;
        }
    });

    applyScannedBtn.addEventListener("click", () => {
        clearSolution();
        cubeState = cloneState(scannedCube);
        appliedMoves = [];
        syncAllUI();
        closeScanner();
    });

    document.getElementById("openScannerBtn").addEventListener("click", openScanner);
    document.getElementById("closeScannerBtn").addEventListener("click", closeScanner);

    async function checkBackend() {
        try {
            const resp = await fetch("/api/health");
            const data = await resp.json();
            if (data.ok && data.solverReady) {
                backendStatus.textContent = "C++ IDA* Solver Ready";
                backendStatus.classList.add("ready");
            } else {
                backendStatus.textContent = "Solver Binary Missing";
                backendStatus.classList.add("error");
            }
        } catch (_) {
            backendStatus.textContent = "Server Offline";
            backendStatus.classList.add("error");
        }
    }

    buildCubies();
    updateCameraTransform();
    syncAllUI();
    renderSolutionChips();
    checkBackend();
})();
