#include "ffmpeg_pipe.hpp"

#include <sstream>
#include <utility>

#ifdef _WIN32
  #define POPEN_BIN(cmd) _popen((cmd), "wb")
  #define PCLOSE_BIN(fp) _pclose(fp)
#else
  #define POPEN_BIN(cmd) popen((cmd), "w")
  #define PCLOSE_BIN(fp) pclose(fp)
#endif

namespace framecast {

FFmpegPipe::FFmpegPipe(int width, int height, int fps, std::string ingestUrl)
    : width_(width),
      height_(height),
      fps_(fps),
      ingestUrl_(std::move(ingestUrl)) {}

FFmpegPipe::~FFmpegPipe() {
  stop();
}

bool FFmpegPipe::start() {
  if (pipe_ != nullptr) return true;

  std::ostringstream cmd;
  cmd << "ffmpeg -y -fflags nobuffer -flags low_delay "
      << "-f rawvideo -pix_fmt bgra "
      << "-s " << width_ << "x" << height_ << " "
      << "-r " << fps_ << " "
      << "-i pipe:0 "
      << "-f mpegts -codec:v mpeg1video -pix_fmt yuv420p "
      << "-b:v 2500k -bf 0 -g 15 -muxdelay 0 "
      << ingestUrl_;

  pipe_ = POPEN_BIN(cmd.str().c_str());
  return pipe_ != nullptr;
}

bool FFmpegPipe::writeFrame(const uint8_t* bgraData, int rowBytes, bool flipVertical) {
  if (!pipe_ || !bgraData || rowBytes <= 0) return false;

  const size_t visibleRowBytes = static_cast<size_t>(width_) * 4;

  for (int y = 0; y < height_; ++y) {
    const int srcY = flipVertical ? (height_ - 1 - y) : y;
    const uint8_t* rowPtr =
        bgraData + static_cast<size_t>(srcY) * static_cast<size_t>(rowBytes);

    if (std::fwrite(rowPtr, 1, visibleRowBytes, pipe_) < visibleRowBytes) {
      return false;
    }
  }

  return true;
}

void FFmpegPipe::stop() {
  if (pipe_ != nullptr) {
    PCLOSE_BIN(pipe_);
    pipe_ = nullptr;
  }
}

} // namespace framecast
