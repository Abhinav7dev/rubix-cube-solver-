cmake_minimum_required(VERSION 3.20)
project(rubiks_cube_solver)

set(CMAKE_CXX_STANDARD 14)

find_package(OpenCV QUIET)

include_directories(Model)
include_directories(${CMAKE_SOURCE_DIR})

set(SOURCE_FILES
        main.cpp
        Model/RubiksCube.cpp
        Model/RubiksCube.h
        Model/RubiksCube3dArray.cpp
        Model/RubiksCube1dArray.cpp
        Model/RubiksCubeBitboard.cpp
        Solver/DFSSolver.h
        Solver/BFSSolver.h
        Solver/IDDFSSolver.h
        Solver/IDAstarSolver.h
        PatternDatabases/NibbleArray.cpp
        PatternDatabases/NibbleArray.h
        PatternDatabases/PatternDatabase.cpp
        PatternDatabases/PatternDatabase.h
        PatternDatabases/PermutationIndexer.h
        PatternDatabases/CornerPatternDatabase.cpp
        PatternDatabases/CornerPatternDatabase.h
        PatternDatabases/CornerDBMaker.cpp
        PatternDatabases/CornerDBMaker.h
        PatternDatabases/math.cpp
        PatternDatabases/math.h
        bits/stdc++.h
)

if (OpenCV_FOUND)
    message(STATUS "OpenCV found: enabling CubeScanner webcam support.")
    include_directories(${OpenCV_INCLUDE_DIRS})
    list(APPEND SOURCE_FILES Scanner/CubeScanner.cpp Scanner/CubeScanner.h)
else ()
    message(STATUS "OpenCV not found: building without CubeScanner webcam support.")
endif ()

add_executable(rubiks_cube_solver ${SOURCE_FILES})

if (OpenCV_FOUND)
    target_compile_definitions(rubiks_cube_solver PRIVATE USE_OPENCV)
    target_link_libraries(rubiks_cube_solver ${OpenCV_LIBS})
endif ()
