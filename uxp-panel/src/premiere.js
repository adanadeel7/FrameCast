function getPremiere() {
  try {
    return typeof require === "function" ? require("premierepro") : null;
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
      // TODO 1: Trigger Premiere playback toggle (or log if unsupported in your build)
      return "Toggled playback";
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
