# Rubik's Cube Solver

A C++ Rubik's Cube solver implementing multiple cube representations (3D array, 1D array, and 64-bit Bitboard) and search algorithms (DFS, BFS, IDDFS, and IDA* with a Corner Pattern Database), plus optional OpenCV webcam scanning.
![Rubik's Cube Solver 3D Frontend](uploads/image.png)
## Features

- **Cube Models**: `RubiksCube3dArray`, `RubiksCube1dArray`, `RubiksCubeBitboard`
- **Solvers**: `DFSSolver`, `BFSSolver`, `IDDFSSolver`, `IDAstarSolver`
- **Pattern Database**: `CornerPatternDatabase` & `CornerDBMaker` (auto-generates `Databases/cornerDepth5V1.txt` on first run if missing)
- **Optional Webcam Scanner**: `CubeScanner` (enabled automatically when OpenCV is found by CMake)

## Build & Run

### Option 1: Direct `g++` (no OpenCV required)

```bash
g++ -std=c++14 -O2 -static-libgcc -static-libstdc++ -I. -IModel main.cpp Model/RubiksCube.cpp Model/RubiksCube3dArray.cpp Model/RubiksCube1dArray.cpp Model/RubiksCubeBitboard.cpp PatternDatabases/CornerDBMaker.cpp PatternDatabases/CornerPatternDatabase.cpp PatternDatabases/NibbleArray.cpp PatternDatabases/PatternDatabase.cpp PatternDatabases/math.cpp -o rubiks_cube_solver.exe
```

Run interactively:

```bash
./rubiks_cube_solver.exe
```

Or run an instant 8-move scramble demo:

```bash
./rubiks_cube_solver.exe --demo 8
```

### Option 3: Interactive 3D Web Frontend (Recommended for Demo)

```powershell
.\start_frontend.bat
```

Or manually:

```powershell
node server.js
```

Then open http://127.0.0.1:3000 in your browser. It connects directly to `rubiks_cube_solver.exe` (C++ IDA* + Corner Pattern Database) and includes an interactive 3D cube, step-by-step solution playback, 2D sticker painter, and browser webcam scanning.

### Option 2: CMake with OpenCV (MSYS2 UCRT64 / CLion)

```powershell
$env:Path = "C:\msys64\ucrt64\bin;" + $env:Path
cmake -B build -G Ninja -DCMAKE_C_COMPILER=C:/msys64/ucrt64/bin/gcc.exe -DCMAKE_CXX_COMPILER=C:/msys64/ucrt64/bin/g++.exe
cmake --build build
```

Run the OpenCV-enabled build (with webcam scanning):

```powershell
.\run_opencv_solver.bat
```

*(Note: `run_opencv_solver.bat` prepends `C:\msys64\ucrt64\bin` to `PATH` so MSYS2's `Qt6` and `OpenCV` DLLs load ahead of Anaconda's `Library\bin`. In CLion, add `PATH=C:\msys64\ucrt64\bin;%PATH%` in your Run Configuration's Environment Variables.)*
