#pragma once

#include <cstdint>
#include <string>

#ifdef _WIN32
  #ifndef WIN32_LEAN_AND_MEAN
    #define WIN32_LEAN_AND_MEAN
  #endif
  #include <windows.h>
#else
  #include <cstdio>
#endif

namespace framecast {

class FFmpegPipe {
public:
  FFmpegPipe(
      int width,
      int height,
      int fps,
      std::string ingestUrl = "http://localhost:3000/ingest");
  ~FFmpegPipe();

  // Disable copying so two instances never double-close the same OS handle
  FFmpegPipe(const FFmpegPipe&) = delete;
  FFmpegPipe& operator=(const FFmpegPipe&) = delete;

  bool start();
  bool writeFrame(const uint8_t* bgraData, int rowBytes, bool flipVertical = false);
  void stop();
  bool isRunning() const;

private:
  int width_;
  int height_;
  int fps_;
  std::string ingestUrl_;

#ifdef _WIN32
  HANDLE stdinWrite_ = nullptr;
  HANDLE processHandle_ = nullptr;
#else
  FILE* pipe_ = nullptr;
#endif
};

} // namespace framecast
