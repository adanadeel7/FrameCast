#pragma once

#include <cstdint>
#include <cstdio>
#include <string>

namespace framecast {

class FFmpegPipe {
public:
  FFmpegPipe(
      int width,
      int height,
      int fps,
      std::string ingestUrl = "http://localhost:3000/ingest");
  ~FFmpegPipe();

  // Disable copying so two instances never double-close the same FILE* pipe
  FFmpegPipe(const FFmpegPipe&) = delete;
  FFmpegPipe& operator=(const FFmpegPipe&) = delete;

  bool start();
  bool writeFrame(const uint8_t* bgraData, int rowBytes, bool flipVertical = false);
  void stop();
  bool isRunning() const { return pipe_ != nullptr; }

private:
  int width_;
  int height_;
  int fps_;
  std::string ingestUrl_;
  FILE* pipe_ = nullptr;
};

} // namespace framecast
