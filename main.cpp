#include <bits/stdc++.h>
#include "Solver/DFSSolver.h"
#include "Solver/BFSSolver.h"
#include "Solver/IDDFSSolver.h"
#include "Solver/IDAstarSolver.h"
#include "PatternDatabases/CornerDBMaker.h"

#ifdef USE_OPENCV
#include "Scanner/CubeScanner.h"
#endif

using namespace std;

namespace {

bool fileExists(const string &path) {
    ifstream f(path, ios::binary);
    return f.is_open();
}

bool canWriteFile(const string &path) {
    ofstream f(path, ios::binary | ios::app);
    return f.is_open();
}

string resolveDatabasePath() {
    const vector<string> candidates = {
        "Databases/cornerDepth5V1.txt",
        "../Databases/cornerDepth5V1.txt",
        "C:\\Users\\MyNewAccount\\Desktop\\Rubic-cube\\Databases\\cornerDepth5V1.txt"
    };

    for (const auto &path : candidates) {
        if (fileExists(path)) return path;
    }

    for (const auto &path : candidates) {
        if (canWriteFile(path)) {
            remove(path.c_str());
            return path;
        }
    }

    return candidates.back();
}

void ensureCornerDatabase(const string &fileName, bool forceRegenerate = false, bool quiet = false) {
    if (!forceRegenerate && fileExists(fileName)) {
        return;
    }

    if (!quiet) {
        cout << "Generating depth-5 corner pattern database at: " << fileName << "\n";
    }
    // Depth 5 BFS leaves unreached states at >= 6 moves, so 0x66 (6) keeps the heuristic admissible.
    CornerDBMaker dbMaker(fileName, 0x66);
    dbMaker.bfsAndStore(5);
    if (!quiet) {
        cout << "Database saved.\n\n";
    }
}

bool parseMoveToken(const string &token, RubiksCube::MOVE &outMove) {
    static const unordered_map<string, RubiksCube::MOVE> moveMap = {
        {"L",  RubiksCube::MOVE::L},      {"L'", RubiksCube::MOVE::LPRIME}, {"L2", RubiksCube::MOVE::L2},
        {"R",  RubiksCube::MOVE::R},      {"R'", RubiksCube::MOVE::RPRIME}, {"R2", RubiksCube::MOVE::R2},
        {"U",  RubiksCube::MOVE::U},      {"U'", RubiksCube::MOVE::UPRIME}, {"U2", RubiksCube::MOVE::U2},
        {"D",  RubiksCube::MOVE::D},      {"D'", RubiksCube::MOVE::DPRIME}, {"D2", RubiksCube::MOVE::D2},
        {"F",  RubiksCube::MOVE::F},      {"F'", RubiksCube::MOVE::FPRIME}, {"F2", RubiksCube::MOVE::F2},
        {"B",  RubiksCube::MOVE::B},      {"B'", RubiksCube::MOVE::BPRIME}, {"B2", RubiksCube::MOVE::B2}
    };

    auto it = moveMap.find(token);
    if (it == moveMap.end()) return false;
    outMove = it->second;
    return true;
}

bool parseColorChar(char ch, RubiksCube::COLOR &outColor) {
    switch (toupper(static_cast<unsigned char>(ch))) {
        case 'W': outColor = RubiksCube::COLOR::WHITE;  return true;
        case 'G': outColor = RubiksCube::COLOR::GREEN;  return true;
        case 'R': outColor = RubiksCube::COLOR::RED;    return true;
        case 'B': outColor = RubiksCube::COLOR::BLUE;   return true;
        case 'O': outColor = RubiksCube::COLOR::ORANGE; return true;
        case 'Y': outColor = RubiksCube::COLOR::YELLOW; return true;
        default: return false;
    }
}

string serializeCubeState(const RubiksCube &cube) {
    string state;
    state.reserve(54);
    for (int f = 0; f < 6; ++f) {
        for (int r = 0; r < 3; ++r) {
            for (int c = 0; c < 3; ++c) {
                state.push_back(RubiksCube::getColorLetter(
                    cube.getColor(static_cast<RubiksCube::FACE>(f), r, c)
                ));
            }
        }
    }
    return state;
}

string escapeJson(const string &s) {
    string out;
    out.reserve(s.size());
    for (char ch : s) {
        if (ch == '\\' || ch == '"') out.push_back('\\');
        out.push_back(ch);
    }
    return out;
}

void printJsonSolveResult(const string &state, const vector<RubiksCube::MOVE> &solution, long long timeMs) {
    cout << "{\"ok\":true,\"state\":\"" << state << "\",\"solution\":[";
    for (size_t i = 0; i < solution.size(); ++i) {
        if (i > 0) cout << ",";
        cout << "\"" << RubiksCube::getMove(solution[i]) << "\"";
    }
    cout << "],\"moveCount\":" << solution.size() << ",\"timeMs\":" << timeMs << "}\n";
}

void printJsonError(const string &msg) {
    cout << "{\"ok\":false,\"error\":\"" << escapeJson(msg) << "\"}\n";
}

void solveWithIDAstar(RubiksCubeBitboard cube, const string &dbPath) {
    ensureCornerDatabase(dbPath);
    IDAstarSolver<RubiksCubeBitboard, HashBitboard> solver(cube, dbPath);
    vector<RubiksCube::MOVE> solveMoves = solver.solve();

    cout << "Solution (" << solveMoves.size() << " moves): ";
    for (auto move : solveMoves) {
        cout << cube.getMove(move) << " ";
    }
    cout << "\n\n";
    solver.rubiksCube.print();
}

void runRandomScrambleDemo(const string &dbPath, unsigned int depth) {
    RubiksCubeBitboard cube;
    vector<RubiksCube::MOVE> shuffleMoves = cube.randomShuffleCube(depth);

    cout << "Scramble (" << depth << " moves): ";
    for (auto move : shuffleMoves) {
        cout << cube.getMove(move) << " ";
    }
    cout << "\n\n";
    cube.print();

    solveWithIDAstar(cube, dbPath);
}

void runCustomScramble(const string &dbPath) {
    cout << "Enter scramble moves separated by spaces (e.g. R U R' U' F2): ";
    string line;
    getline(cin >> ws, line);

    istringstream iss(line);
    string token;
    RubiksCubeBitboard cube;
    vector<RubiksCube::MOVE> applied;

    while (iss >> token) {
        RubiksCube::MOVE m;
        if (!parseMoveToken(token, m)) {
            cout << "Invalid move token: " << token << "\n";
            return;
        }
        cube.move(m);
        applied.push_back(m);
    }

    if (applied.empty()) {
        cout << "No moves entered.\n";
        return;
    }

    cout << "\nScrambled cube:\n";
    cube.print();

    solveWithIDAstar(cube, dbPath);
}

int runSolveMovesJson(const string &movesLine, const string &dbPath) {
    RubiksCubeBitboard cube;
    istringstream iss(movesLine);
    string token;
    while (iss >> token) {
        RubiksCube::MOVE m;
        if (!parseMoveToken(token, m)) {
            printJsonError("Invalid move token: " + token);
            return 1;
        }
        cube.move(m);
    }

    string state = serializeCubeState(cube);
    ensureCornerDatabase(dbPath, false, true);
    auto t0 = chrono::steady_clock::now();
    IDAstarSolver<RubiksCubeBitboard, HashBitboard> solver(cube, dbPath);
    vector<RubiksCube::MOVE> solveMoves = solver.solve();
    auto elapsed = chrono::duration_cast<chrono::milliseconds>(chrono::steady_clock::now() - t0).count();

    printJsonSolveResult(state, solveMoves, elapsed);
    return 0;
}

int runSolveColorsJson(const string &colors, const string &dbPath) {
    if (colors.size() != 54) {
        printJsonError("Expected 54 color characters (U, L, F, R, B, D faces), got " + to_string(colors.size()));
        return 1;
    }

    const char expectedCenters[6] = {'W', 'G', 'R', 'B', 'O', 'Y'};
    unordered_map<char, int> counts;
    RubiksCubeBitboard cube;

    for (int f = 0; f < 6; ++f) {
        for (int r = 0; r < 3; ++r) {
            for (int c = 0; c < 3; ++c) {
                char ch = static_cast<char>(toupper(static_cast<unsigned char>(colors[f * 9 + r * 3 + c])));
                RubiksCube::COLOR clr;
                if (!parseColorChar(ch, clr)) {
                    printJsonError(string("Invalid color character: ") + ch);
                    return 1;
                }
                if (r == 1 && c == 1 && ch != expectedCenters[f]) {
                    printJsonError("Center stickers must follow standard orientation: U=W, L=G, F=R, R=B, B=O, D=Y");
                    return 1;
                }
                counts[ch]++;
                cube.setColor(static_cast<RubiksCube::FACE>(f), r, c, clr);
            }
        }
    }

    for (char expected : expectedCenters) {
        if (counts[expected] != 9) {
            printJsonError(string("Each color must appear exactly 9 times (color ") + expected + " appeared " + to_string(counts[expected]) + " times)");
            return 1;
        }
    }

    ensureCornerDatabase(dbPath, false, true);
    auto t0 = chrono::steady_clock::now();
    IDAstarSolver<RubiksCubeBitboard, HashBitboard> solver(cube, dbPath);
    vector<RubiksCube::MOVE> solveMoves = solver.solve();
    auto elapsed = chrono::duration_cast<chrono::milliseconds>(chrono::steady_clock::now() - t0).count();

    printJsonSolveResult(serializeCubeState(cube), solveMoves, elapsed);
    return 0;
}

} // namespace

int main(int argc, char *argv[]) {
    bool jsonMode = (argc > 1 && (string(argv[1]) == "--solve-moves" || string(argv[1]) == "--solve-colors"));

    try {
        string dbPath = resolveDatabasePath();

        if (argc > 1 && string(argv[1]) == "--solve-moves") {
            string movesArg = (argc > 2) ? argv[2] : "";
            return runSolveMovesJson(movesArg, dbPath);
        }

        if (argc > 1 && string(argv[1]) == "--solve-colors") {
            string colorsArg = (argc > 2) ? argv[2] : "";
            return runSolveColorsJson(colorsArg, dbPath);
        }

        if (argc > 1 && string(argv[1]) == "--demo") {
            unsigned int depth = 8;
            if (argc > 2) {
                int parsed = stoi(argv[2]);
                if (parsed > 0) depth = static_cast<unsigned int>(parsed);
            }
            runRandomScrambleDemo(dbPath, depth);
            return 0;
        }

        cout << "=== Rubik's Cube Solver ===\n";
        cout << "Database path: " << dbPath << "\n\n";
        cout << "1. Solve a random scramble (IDA*)\n";
        cout << "2. Enter custom scramble moves (IDA*)\n";
        cout << "3. Regenerate corner pattern database\n";
#ifdef USE_OPENCV
        cout << "4. Scan cube from webcam (OpenCV)\n";
#endif
        cout << "Choose an option [1]: ";

        string choiceLine;
        getline(cin, choiceLine);
        int choice = 1;
        if (!choiceLine.empty()) {
            choice = stoi(choiceLine);
        }

        if (choice == 1) {
            cout << "Enter scramble length [8]: ";
            string depthLine;
            getline(cin, depthLine);
            unsigned int depth = depthLine.empty() ? 8U : static_cast<unsigned int>(stoi(depthLine));
            runRandomScrambleDemo(dbPath, depth);
        } else if (choice == 2) {
            runCustomScramble(dbPath);
        } else if (choice == 3) {
            ensureCornerDatabase(dbPath, true);
        }
#ifdef USE_OPENCV
        else if (choice == 4) {
            ensureCornerDatabase(dbPath);
            CubeScanner scanner(0);
            RubiksCubeBitboard cube;
            scanner.scan(cube);
            cube.print();
            solveWithIDAstar(cube, dbPath);
        }
#endif
        else {
            cout << "Invalid choice.\n";
            return 1;
        }
    } catch (const exception &ex) {
        if (jsonMode) {
            printJsonError(ex.what());
        } else {
            cerr << "Error: " << ex.what() << "\n";
        }
        return 1;
    } catch (const char *msg) {
        if (jsonMode) {
            printJsonError(msg);
        } else {
            cerr << "Error: " << msg << "\n";
        }
        return 1;
    }

    return 0;
}
