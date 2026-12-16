export type GameId = 'tavla' | 'dama' | 'chess' | 'sudoku' | 'cards';
export type GameMode = 'ai' | 'local' | 'wifi';

export interface NetMessage {
  type: 'move' | 'state' | 'chat' | 'restart' | 'meta';
  gameId: string;
  payload: unknown;
  sender?: string;
  ts?: number;
}

export interface MultiplayerController {
  status: 'idle' | 'creating' | 'waiting' | 'connecting' | 'connected' | 'error';
  roomCode: string | null;
  isHost: boolean;
  peerName: string;
  myName: string;
  error: string | null;
  lanRooms: Array<{ code: string; host: string; gameId: string }>;
  createRoom: (gameId: string, playerName: string) => Promise<string>;
  joinRoom: (roomCode: string, playerName: string) => Promise<void>;
  send: (msg: NetMessage) => void;
  subscribe: (handler: (msg: NetMessage) => void) => () => void;
  disconnect: () => void;
}

export interface GameProps {
  mp: MultiplayerController;
  onBack: () => void;
  onOpenWifi: () => void;
}
