function getPremiere() {
  try {
    return typeof require === "function" ? require("premierepro") : null;
  } catch {
    return null;
  }
}

function formatTimecode(seconds, fps = 30) {
  const safeSec = Math.max(0, Number(seconds) || 0);
  const totalFrames = Math.floor(safeSec * fps);
  const frames = totalFrames % fps;
  const totalSeconds = Math.floor(totalFrames / fps);
  const secs = totalSeconds % 60;
  const mins = Math.floor(totalSeconds / 60) % 60;
  const hrs = Math.floor(totalSeconds / 3600);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

async function getTimelineStatus() {
  const ppro = getPremiere();
  if (!ppro) return null;

  try {
    const project = await ppro.Project.getActiveProject();
    if (!project) {
      return { playing: false, sequenceName: null, timecode: "00:00:00:00" };
    }
    const sequence = await project.getActiveSequence();
    if (!sequence) {
      return { playing: false, sequenceName: null, timecode: "00:00:00:00" };
    }

    const pos = await sequence.getPlayerPosition();
    return {
      playing: false,
      sequenceName: sequence.name || "Active Sequence",
      timecode: formatTimecode(pos?.seconds ?? 0),
    };
  } catch {
    return null;
  }
}

async function executePremiereCommand(cmd) {
  const ppro = getPremiere();
  if (!ppro) {
    return `Preview mode (not inside Premiere): ${cmd.action}`;
  }

  const project = await ppro.Project.getActiveProject();
  if (!project) return "No active Premiere project";

  const sequence = await project.getActiveSequence();
  if (!sequence) return "No active sequence";

  switch (cmd.action) {
    case "PLAY_PAUSE": {
      if (typeof sequence.play === "function") {
        await sequence.play();
        return "Toggled playback";
      }
      if (ppro.Application && typeof ppro.Application.executeAction === "function") {
        await ppro.Application.executeAction("cmd.transport.play.toggle");
        return "Toggled playback";
      }
      return "PLAY_PAUSE not exposed in this Premiere UXP build (press Spacebar in Premiere)";
    }

    case "STEP_FRAME": {
      const pos = await sequence.getPlayerPosition();
      const frameSize = await sequence.getTimebase();
      const delta =
        cmd.direction === "forward" ? Number(frameSize) : -Number(frameSize);
      const nextTicks = Math.max(0, Number(pos.ticks) + delta);

      const nextTime = ppro.TickTime.createWithTicks(String(nextTicks));
      await sequence.setPlayerPosition(nextTime);

      return `Stepped ${cmd.direction}`;
    }

    case "ADD_MARKER": {
      const pos = await sequence.getPlayerPosition();
      const markers = await ppro.Markers.getMarkers(sequence);
      const comment = cmd.comment || "FrameCast Marker";

      project.lockedAccess(() => {
        project.executeTransaction((compound) => {
          const action = markers.createAddMarkerAction(
            comment,
            "Comment",
            pos,
            ppro.TickTime.createWithTicks("0"),
            comment,
          );
          compound.addAction(action);
        }, "FrameCast Marker");
      });

      return `Added marker: ${comment}`;
    }

    default:
      return `Unknown action: ${cmd.action}`;
  }
}
