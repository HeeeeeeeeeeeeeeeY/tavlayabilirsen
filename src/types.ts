export type GameId = 'tavla' | 'dama' | 'chess' | 'sudoku' | 'cards' | 'liarsbar';
export type GameMode = 'ai' | 'local' | 'wifi';

export interface NetMessage {
  type: 'move' | 'state' | 'chat' | 'restart' | 'meta';
  gameId: string;
  payload: unknown;
  sender?: string;
  ts?: number;
}

export interface OnlineRoom {
  code: string;
  host: string;
  gameId: string;
  sameWifi: boolean;
  updatedAt: number;
}

export interface OnlinePlayer {
  id: string;
  name: string;
  gameId: string;
  status: 'lobby' | 'waiting' | 'playing';
  roomCode?: string;
  sameWifi: boolean;
  updatedAt: number;
}

export interface MultiplayerController {
  status: 'idle' | 'creating' | 'waiting' | 'connecting' | 'connected' | 'error';
  roomCode: string | null;
  isHost: boolean;
  peerName: string;
  myName: string;
  error: string | null;
  lanRooms: Array<{ code: string; host: string; gameId: string }>;
  onlineRooms: OnlineRoom[];
  onlinePlayers: OnlinePlayer[];
  sameWifiCount: number;
  onlineCount: number;
  createRoom: (gameId: string, playerName: string) => Promise<string>;
  joinRoom: (roomCode: string, playerName: string) => Promise<void>;
  quickMatch: (gameId: string, playerName: string) => Promise<'joined' | 'created'>;
  setPresenceContext: (playerName: string, gameId: string) => void;
  send: (msg: NetMessage) => void;
  subscribe: (handler: (msg: NetMessage) => void) => () => void;
  disconnect: () => void;
}

export interface GameProps {
  mp: MultiplayerController;
  onBack: () => void;
  onOpenWifi: () => void;
}
