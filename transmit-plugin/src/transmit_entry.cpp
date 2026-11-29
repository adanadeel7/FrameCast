#include "ffmpeg_pipe.hpp"

#include "PrSDKPPixSuite.h"
#include "PrSDKPixelFormat.h"
#include "PrSDKTransmit.h"

#include <cstdint>
#include <cstring>
#include <memory>

namespace {

// Unique 16-byte plugin GUID for FrameCast
constexpr prPluginID kFrameCastPluginID = {
    0x46, 0x52, 0x41, 0x4D, 0x45, 0x43, 0x41, 0x53,
    0x54, 0x54, 0x52, 0x41, 0x4E, 0x53, 0x4D, 0x01};

void CopyAsciiToUtf16(const char* src, prUTF16Char* dst, size_t maxChars) {
  size_t i = 0;
  for (; i + 1 < maxChars && src[i] != '\0'; ++i) {
    dst[i] = static_cast<prUTF16Char>(static_cast<unsigned char>(src[i]));
  }
  dst[i] = 0;
}

struct FrameCastInstance {
  SPBasicSuite* spBasic = nullptr;
  PrSDKPPixSuite* ppixSuite = nullptr;
  std::unique_ptr<framecast::FFmpegPipe> pipe;
  int width = 0;
  int height = 0;
};

tmResult Startup(tmStdParms* /*ioStdParms*/, tmPluginInfo* outPluginInfo) {
  std::memset(outPluginInfo, 0, sizeof(tmPluginInfo));

  outPluginInfo->outIdentifier = kFrameCastPluginID;
  outPluginInfo->outPriority = 0;
  outPluginInfo->outInterfaceVersion = tmInterfaceVersion;

  outPluginInfo->outAudioAvailable = kPrFalse;
  outPluginInfo->outAudioDefaultEnabled = kPrFalse;
  outPluginInfo->outClockAvailable = kPrFalse;
  outPluginInfo->outVideoAvailable = kPrTrue;
  outPluginInfo->outVideoDefaultEnabled = kPrTrue;
  outPluginInfo->outHideInUI = kPrFalse;
  outPluginInfo->outHasSetup = kPrFalse;
  outPluginInfo->outPushAudioAvailable = kPrTrue;
  outPluginInfo->outHasStreaming = kPrFalse;

  CopyAsciiToUtf16("FrameCast", outPluginInfo->outDisplayName, 256);
  return tmResult_Success;
}

tmResult Shutdown(tmStdParms* /*ioStdParms*/) {
  return tmResult_Success;
}

tmResult CreateInstance(const tmStdParms* inStdParms, tmInstance* ioInstance) {
  auto* inst = new FrameCastInstance();

  if (inStdParms && inStdParms->piSuites && inStdParms->piSuites->utilFuncs) {
    inst->spBasic = inStdParms->piSuites->utilFuncs->getSPBasicSuite();
    if (inst->spBasic) {
      inst->spBasic->AcquireSuite(
          kPrSDKPPixSuite,
          kPrSDKPPixSuiteVersion,
          const_cast<const void**>(reinterpret_cast<void**>(&inst->ppixSuite)));
    }
  }

  ioInstance->ioPrivateInstanceData = inst;
  return tmResult_Success;
}

tmResult DisposeInstance(const tmStdParms* /*inStdParms*/, tmInstance* ioInstance) {
  auto* inst = static_cast<FrameCastInstance*>(ioInstance->ioPrivateInstanceData);
  if (inst) {
    if (inst->pipe) {
      inst->pipe->stop();
    }
    if (inst->spBasic && inst->ppixSuite) {
      inst->spBasic->ReleaseSuite(kPrSDKPPixSuite, kPrSDKPPixSuiteVersion);
    }
    delete inst;
    ioInstance->ioPrivateInstanceData = nullptr;
  }
  return tmResult_Success;
}

tmResult QueryVideoMode(
    const tmStdParms* /*inStdParms*/,
    const tmInstance* /*inInstance*/,
    csSDK_int32 inQueryIterationIndex,
    tmVideoMode* outVideoMode) {
  if (inQueryIterationIndex > 0) {
    return tmResult_Success;
  }

  std::memset(outVideoMode, 0, sizeof(tmVideoMode));
  outVideoMode->outWidth = 0;   // 0 = accept any sequence width
  outVideoMode->outHeight = 0;  // 0 = accept any sequence height
  outVideoMode->outPARNum = 0;  // 0 = accept any pixel aspect ratio
  outVideoMode->outPARDen = 0;
  outVideoMode->outFieldType = prFieldsAny;
  outVideoMode->outPixelFormat = PrPixelFormat_BGRA_4444_8u;
  outVideoMode->outLatency = 0;

  return tmResult_Success;
}

tmResult ActivateDeactivate(
    const tmStdParms* /*inStdParms*/,
    const tmInstance* inInstance,
    PrActivationEvent /*inActivationEvent*/,
    prBool /*inAudioActive*/,
    prBool inVideoActive) {
  auto* inst = static_cast<FrameCastInstance*>(inInstance->ioPrivateInstanceData);
  if (inst && !inVideoActive && inst->pipe) {
    inst->pipe->stop();
  }
  return tmResult_Success;
}

tmResult PushVideo(
    const tmStdParms* /*inStdParms*/,
    const tmInstance* inInstance,
    const tmPushVideo* inPushVideo) {
  auto* inst = static_cast<FrameCastInstance*>(inInstance->ioPrivateInstanceData);
  if (!inst || !inst->ppixSuite || !inPushVideo || !inPushVideo->inFrames) {
    return tmResult_Success;
  }

  for (csSDK_size_t i = 0; i < inPushVideo->inFrameCount; ++i) {
    PPixHand frame = inPushVideo->inFrames[i].inFrame;
    if (!frame) continue;

    // Stream the primary frame (index 0) to FFmpeg
    if (i == 0) {
      prRect bounds{};
      csSDK_int32 rowBytes = 0;
      char* pixels = nullptr;

      inst->ppixSuite->GetBounds(frame, &bounds);
      inst->ppixSuite->GetRowBytes(frame, &rowBytes);
      inst->ppixSuite->GetPixels(frame, PrPPixBufferAccess_ReadOnly, &pixels);

      const int width = bounds.right - bounds.left;
      const int height = bounds.bottom - bounds.top;

      if (width > 0 && height > 0 && pixels) {
        if (!inst->pipe || width != inst->width || height != inst->height) {
          if (inst->pipe) {
            inst->pipe->stop();
          }
          inst->pipe = std::make_unique<framecast::FFmpegPipe>(width, height, 30);
          inst->pipe->start();
          inst->width = width;
          inst->height = height;
        }

        if (inst->pipe) {
          // Premiere Windows BGRA PPix buffers are stored bottom-up
          inst->pipe->writeFrame(
              reinterpret_cast<const uint8_t*>(pixels),
              rowBytes,
              true);
        }
      }
    }

    // Required by PrSDKTransmit.h: the plugin must dispose every pushed PPixHand
    inst->ppixSuite->Dispose(frame);
  }

  return tmResult_Success;
}

tmResult StartPushAudio(
    const tmStdParms* /*inStdParms*/,
    const tmInstance* /*inInstance*/,
    PrTime /*inStartTime*/,
    float /*inSpeed*/,
    PrTime /*inInTime*/,
    PrTime /*inOutTime*/,
    prBool /*inLoop*/,
    prBool /*inScrubbing*/,
    csSDK_uint32* outSamplesPerFrame) {
  if (outSamplesPerFrame) {
    *outSamplesPerFrame = 1024;
  }
  return tmResult_Success;
}

tmResult PushAudio(
    const tmStdParms* /*inStdParms*/,
    const tmInstance* /*inInstance*/,
    const tmPushAudio* /*inPushAudio*/) {
  return tmResult_Success;
}

tmResult StopPushAudio(
    const tmStdParms* /*inStdParms*/,
    const tmInstance* /*inInstance*/) {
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
    prBool inLoadModule,
    piSuitesPtr /*piSuites*/,
    tmModule* outModule) {
  if (!inLoadModule) {
    return tmResult_Success;
  }
  if (inInterfaceVersion < tmInterfaceVersion1) {
    return tmResult_ErrorUnsupported;
  }

  std::memset(outModule, 0, sizeof(tmModule));
  outModule->Startup = Startup;
  outModule->Shutdown = Shutdown;
  outModule->CreateInstance = CreateInstance;
  outModule->DisposeInstance = DisposeInstance;
  outModule->QueryVideoMode = QueryVideoMode;
  outModule->ActivateDeactivate = ActivateDeactivate;
  outModule->PushVideo = PushVideo;
  outModule->StartPushAudio = StartPushAudio;
  outModule->PushAudio = PushAudio;
  outModule->StopPushAudio = StopPushAudio;

  return tmResult_Success;
}
