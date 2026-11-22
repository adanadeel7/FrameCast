#include "ffmpeg_pipe.hpp"

#include "PrSDKPPixSuite.h"
#include "PrSDKPixelFormat.h"
#include "PrSDKTransmit.h"

#include <cstdint>
#include <cstring>
#include <cwchar>
#include <memory>

namespace {

struct FrameCastInstance {
  PrSDKPPixSuite* ppixSuite = nullptr;
  std::unique_ptr<framecast::FFmpegPipe> pipe;
  int width = 0;
  int height = 0;
};

tmResult Startup(tmStdParms* /*ioStdParms*/, tmPluginInfo* outPluginInfo) {
  std::wcsncpy(
      reinterpret_cast<wchar_t*>(outPluginInfo->outDisplayName),
      L"FrameCast",
      kPrMaxName - 1);
  outPluginInfo->outHasSetup = kPrFalse;
  outPluginInfo->outHasAudio = kPrFalse; // Video first; audio added in Milestone 5
  outPluginInfo->outHasVideo = kPrTrue;
  return tmResult_Success;
}

tmResult Shutdown(tmStdParms* /*ioStdParms*/) {
  return tmResult_Success;
}

tmResult CreateInstance(tmStdParms* ioStdParms, tmInstance* ioInstance) {
  auto* inst = new FrameCastInstance();

  // Acquire Premiere's PPix suite so PushVideo can read raw pixel buffers
  ioStdParms->ioFuncs->acquireSuite(
      kPrSDKPPixSuite,
      kPrSDKPPixSuiteVersion,
      reinterpret_cast<const void**>(&inst->ppixSuite));

  ioInstance->ioPrivateInstanceData = inst;
  return tmResult_Success;
}

tmResult DisposeInstance(tmStdParms* ioStdParms, tmInstance* ioInstance) {
  auto* inst = static_cast<FrameCastInstance*>(ioInstance->ioPrivateInstanceData);
  if (inst) {
    if (inst->pipe) {
      inst->pipe->stop();
    }
    if (inst->ppixSuite) {
      ioStdParms->ioFuncs->releaseSuite(kPrSDKPPixSuite, kPrSDKPPixSuiteVersion);
    }
    delete inst;
    ioInstance->ioPrivateInstanceData = nullptr;
  }
  return tmResult_Success;
}

tmResult QueryVideoMode(
    tmStdParms* /*ioStdParms*/,
    const tmInstance* /*inInstance*/,
    csSDK_int32 inQueryIterationIndex,
    tmVideoMode* outVideoMode) {
  // Advertise a single supported pixel format (iteration 0 only)
  if (inQueryIterationIndex > 0) {
    return tmResult_IterateComplete;
  }

  outVideoMode->outPixelFormat = PrPixelFormat_BGRA_4444_8u;
  outVideoMode->outWidth = 0;   // 0 = accept any sequence width
  outVideoMode->outHeight = 0;  // 0 = accept any sequence height
  outVideoMode->outPARNum = 1;
  outVideoMode->outPARDen = 1;
  outVideoMode->outFieldType = prFieldsNone;

  return tmResult_Success;
}

tmResult PushVideo(
    tmStdParms* /*ioStdParms*/,
    const tmInstance* inInstance,
    const tmPushVideo* inPushVideo) {
  auto* inst = static_cast<FrameCastInstance*>(inInstance->ioPrivateInstanceData);
  if (!inst || !inst->ppixSuite || !inPushVideo || !inPushVideo->inFrame) {
    return tmResult_Success;
  }

  prRect bounds{};
  csSDK_int32 rowBytes = 0;
  char* pixels = nullptr;

  inst->ppixSuite->GetBounds(inPushVideo->inFrame, &bounds);
  inst->ppixSuite->GetRowBytes(inPushVideo->inFrame, &rowBytes);
  inst->ppixSuite->GetPixels(
      inPushVideo->inFrame,
      PrPPixBufferAccess_ReadOnly,
      &pixels);

  const int width = bounds.right - bounds.left;
  const int height = bounds.bottom - bounds.top;

  if (!inst->pipe || width != inst->width || height != inst->height) {
    if (inst->pipe) {
      inst->pipe->stop();
    }
    inst->pipe = std::make_unique<framecast::FFmpegPipe>(width, height, 30);
    inst->pipe->start();
    inst->width = width;
    inst->height = height;
  }

  if (pixels && inst->pipe) {
    inst->pipe->writeFrame(
        reinterpret_cast<const uint8_t*>(pixels),
        rowBytes,
        true);
  }

  return tmResult_Success;
}

} // namespace

#ifdef _WIN32
  #define FRAMECAST_EXPORT extern "C" __declspec(dllexport)
#else
  #define FRAMECAST_EXPORT extern "C" __attribute__((visibility("default")))
#endif

FRAMECAST_EXPORT tmResult xTransmitEntry(
    csSDK_int32 inInterfaceVersion,
    prBool /*inLoadModule*/,
    piSuitesPtr /*piSuites*/,
    tmModule* outModule) {
  if (inInterfaceVersion < tmInterfaceVersion) {
    return tmResult_Unsupported;
  }

  outModule->Startup = Startup;
  outModule->Shutdown = Shutdown;
  outModule->CreateInstance = CreateInstance;
  outModule->DisposeInstance = DisposeInstance;
  outModule->QueryVideoMode = QueryVideoMode;
  outModule->PushVideo = PushVideo;

  return tmResult_Success;
}