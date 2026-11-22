cmake_minimum_required(VERSION 3.20)
project(FrameCastTransmit LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# 1. Standalone C++ test sender (always builds, no Premiere SDK needed)
add_executable(framecast_test
  src/test_sender.cpp
  src/ffmpeg_pipe.cpp
)
target_include_directories(framecast_test PRIVATE include)

# 2. Native Premiere Pro Transmit plugin (.prm) — built when PREMIERE_SDK_DIR is provided
set(PREMIERE_SDK_DIR "" CACHE PATH "Path to Adobe Premiere Pro C++ SDK root (containing Examples/Headers)")

if(PREMIERE_SDK_DIR AND EXISTS "${PREMIERE_SDK_DIR}/Examples/Headers/PrSDKTransmit.h")
  add_library(FrameCastTransmit SHARED
    src/transmit_entry.cpp
    src/ffmpeg_pipe.cpp
  )
  target_include_directories(FrameCastTransmit PRIVATE
    include
    "${PREMIERE_SDK_DIR}/Examples/Headers"
  )
  set_target_properties(FrameCastTransmit PROPERTIES
    PREFIX ""
    SUFFIX ".prm"
  )
  message(STATUS "Building Premiere Pro Transmit plugin: FrameCastTransmit.prm")
else()
  message(STATUS "PREMIERE_SDK_DIR not set — building standalone framecast_test only.")
endif()
