#include "ffmpeg_pipe.hpp"

#include <chrono>
#include <cstdint>
#include <iostream>
#include <thread>
#include <vector>

int main() {
  constexpr int kWidth = 640;
  constexpr int kHeight = 368; // Multiple of 16 for MPEG-1 macroblocks
  constexpr int kFps = 30;
  constexpr int kRowBytes = kWidth * 4;

  framecast::FFmpegPipe pipe(kWidth, kHeight, kFps);
  if (!pipe.start()) {
    std::cerr << "Failed to start FFmpeg pipe. Is ffmpeg in PATH?\n";
    return 1;
  }

  std::cout << "Streaming animated BGRA test frames to http://localhost:3000/ingest...\n";
  std::vector<uint8_t> frame(static_cast<size_t>(kRowBytes) * kHeight);

  for (int f = 0; f < kFps * 15; ++f) {
    for (int y = 0; y < kHeight; ++y) {
      uint8_t* row = frame.data() + static_cast<size_t>(y) * kRowBytes;
      for (int x = 0; x < kWidth; ++x) {
        const size_t offset = static_cast<size_t>(x) * 4;
        row[offset + 0] = static_cast<uint8_t>((x + f * 4) % 256); // B
        row[offset + 1] = static_cast<uint8_t>((y + f * 2) % 256); // G
        row[offset + 2] = 128;                                     // R
        row[offset + 3] = 255;                                     // A
      }
    }

    if (!pipe.writeFrame(frame.data(), kRowBytes, false)) {
      std::cerr << "Failed to write frame " << f << " to FFmpeg pipe.\n";
      break;
    }

    std::this_thread::sleep_for(std::chrono::milliseconds(1000 / kFps));
  }

  pipe.stop();
  return 0;
}