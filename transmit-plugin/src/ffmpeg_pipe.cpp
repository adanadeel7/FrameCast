#include "ffmpeg_pipe.hpp"

#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <regex>
#include <sstream>
#include <utility>

namespace framecast {

namespace {
bool isValidIngestUrl(const std::string& url) {
  static const std::regex kSafeUrl("^https?://[A-Za-z0-9.:/_-]+$");
  return std::regex_match(url, kSafeUrl);
}

void logLine(const std::string& msg) {
  const char* localAppData = std::getenv("LOCALAPPDATA");
  if (!localAppData) return;
  std::filesystem::path logDir = std::filesystem::path(localAppData) / "FrameCast";
  std::error_code ec;
  std::filesystem::create_directories(logDir, ec);
  std::ofstream out(logDir / "transmit.log", std::ios::app);
  if (out) {
    out << msg << "\n";
  }
}
} // namespace

FFmpegPipe::FFmpegPipe(int width, int height, int fps, std::string ingestUrl)
    : width_(width),
      height_(height),
      fps_(fps),
      ingestUrl_(std::move(ingestUrl)) {}

FFmpegPipe::~FFmpegPipe() {
  stop();
}

bool FFmpegPipe::isRunning() const {
#ifdef _WIN32
  return stdinWrite_ != nullptr;
#else
  return pipe_ != nullptr;
#endif
}

bool FFmpegPipe::start() {
  if (isRunning()) return true;
  if (!isValidIngestUrl(ingestUrl_)) {
    logLine("[FFmpegPipe] Rejected unsafe ingest URL");
    return false;
  }

  std::ostringstream cmd;
  cmd << "ffmpeg -y -fflags nobuffer -flags low_delay "
      << "-f rawvideo -pix_fmt bgra "
      << "-s " << width_ << "x" << height_ << " "
      << "-r " << fps_ << " "
      << "-i pipe:0 "
      << "-vf \"scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2\" "
      << "-f mpegts -codec:v mpeg1video -pix_fmt yuv420p "
      << "-b:v 2500k -bf 0 -g 15 -muxdelay 0 "
      << ingestUrl_;

#ifdef _WIN32
  SECURITY_ATTRIBUTES sa{};
  sa.nLength = sizeof(SECURITY_ATTRIBUTES);
  sa.bInheritHandle = TRUE;
  sa.lpSecurityDescriptor = nullptr;

  HANDLE stdinRead = nullptr;
  HANDLE stdinWrite = nullptr;
  if (!CreatePipe(&stdinRead, &stdinWrite, &sa, 0)) {
    logLine("[FFmpegPipe] CreatePipe failed");
    return false;
  }

  // Ensure the write end is NOT inherited by ffmpeg.exe
  SetHandleInformation(stdinWrite, HANDLE_FLAG_INHERIT, 0);

  STARTUPINFOA si{};
  si.cb = sizeof(STARTUPINFOA);
  si.dwFlags = STARTF_USESTDHANDLES;
  si.hStdInput = stdinRead;
  si.hStdOutput = GetStdHandle(STD_OUTPUT_HANDLE);
  si.hStdError = GetStdHandle(STD_ERROR_HANDLE);

  PROCESS_INFORMATION pi{};
  std::string cmdStr = cmd.str();
  BOOL ok = CreateProcessA(
      nullptr,
      cmdStr.data(),
      nullptr,
      nullptr,
      TRUE,              // inherit handles so ffmpeg receives stdinRead
      CREATE_NO_WINDOW,  // works cleanly inside Win32 GUI apps like Premiere Pro
      nullptr,
      nullptr,
      &si,
      &pi);

  CloseHandle(stdinRead);

  if (!ok) {
    DWORD err = GetLastError();
    logLine("[FFmpegPipe] CreateProcessA failed with error " + std::to_string(err) + " for: " + cmdStr);
    CloseHandle(stdinWrite);
    return false;
  }

  CloseHandle(pi.hThread);
  stdinWrite_ = stdinWrite;
  processHandle_ = pi.hProcess;
  logLine("[FFmpegPipe] Started: " + cmdStr);
  return true;
#else
  pipe_ = popen(cmd.str().c_str(), "w");
  return pipe_ != nullptr;
#endif
}

bool FFmpegPipe::writeFrame(const uint8_t* bgraData, int rowBytes, bool flipVertical) {
  if (!isRunning() || !bgraData || rowBytes <= 0) return false;

  const size_t visibleRowBytes = static_cast<size_t>(width_) * 4;

  for (int y = 0; y < height_; ++y) {
    const int srcY = flipVertical ? (height_ - 1 - y) : y;
    const uint8_t* rowPtr =
        bgraData + static_cast<size_t>(srcY) * static_cast<size_t>(rowBytes);

#ifdef _WIN32
    DWORD written = 0;
    if (!WriteFile(stdinWrite_, rowPtr, static_cast<DWORD>(visibleRowBytes), &written, nullptr) ||
        written < visibleRowBytes) {
      logLine("[FFmpegPipe] WriteFile failed — stopping pipe");
      stop();
      return false;
    }
#else
    if (std::fwrite(rowPtr, 1, visibleRowBytes, pipe_) < visibleRowBytes) {
      stop();
      return false;
    }
#endif
  }

  return true;
}

void FFmpegPipe::stop() {
#ifdef _WIN32
  if (stdinWrite_ != nullptr) {
    CloseHandle(stdinWrite_);
    stdinWrite_ = nullptr;
  }
  if (processHandle_ != nullptr) {
    WaitForSingleObject(processHandle_, 2000);
    CloseHandle(processHandle_);
    processHandle_ = nullptr;
  }
#else
  if (pipe_ != nullptr) {
    pclose(pipe_);
    pipe_ = nullptr;
  }
#endif
}

} // namespace framecast
