export type ClientRole = "uxp" | "viewer";

export type RemoteCommand =
  | { action: "PLAY_PAUSE" }
  | { action: "STEP_FRAME"; direction: "forward" | "backward" }
  | { action: "ADD_MARKER"; comment?: string };

export interface TimelineStatus {
  playing: boolean;
  sequenceName: string | null;
  timecode: string;
}

export interface ClientToServerEvents {
  register: (role: ClientRole) => void;
  command: (cmd: RemoteCommand) => void;
  status: (state: TimelineStatus) => void;
}

export interface ServerToClientEvents {
  command: (cmd: RemoteCommand) => void;
  status: (state: TimelineStatus) => void;
  peers: (info: { uxpConnected: boolean; viewerCount: number }) => void;
}