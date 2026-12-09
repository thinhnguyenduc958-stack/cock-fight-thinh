import {
  ClientNetMessage,
  NetPlayerInputPayload,
  NetRoomState,
  NetWorldSnapshot,
  ServerNetMessage,
} from '../game/netTypes';
import {ArenaMapId, EquipmentIconId, RoosterId} from '../types/game';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected';

export type MatchStartPayload = Extract<ServerNetMessage, {type: 'match_start'}>;
export type MatchOverPayload = Extract<ServerNetMessage, {type: 'match_over'}>;

interface MultiplayerListeners {
  onConnectionChange?: (state: ConnectionState) => void;
  onPingMs?: (ms: number) => void;
  onRoomState?: (room: NetRoomState | null) => void;
  onQuickMatchWaiting?: (waiting: boolean) => void;
  onMatchStart?: (payload: MatchStartPayload) => void;
  onWorldSnapshot?: (snapshot: NetWorldSnapshot) => void;
  onMatchOver?: (payload: MatchOverPayload) => void;
  onError?: (message: string) => void;
  onRoomClosed?: (reason: string) => void;
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private connState: ConnectionState = 'disconnected';
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldStayConnected = false;
  private inputSeq = 0;

  private lastRoomId: string | null = null;
  private lastReconnectToken: string | null = null;
  private lastPlayerId: string | null = null;

  public currentRoom: NetRoomState | null = null;
  public activeMatchStart: MatchStartPayload | null = null;
  public latestSnapshot: NetWorldSnapshot | null = null;
  public pingMs = 0;

  private subscribers = new Set<MultiplayerListeners>();

  subscribe(listener: MultiplayerListeners): () => void {
    this.subscribers.add(listener);
    return () => {
      this.subscribers.delete(listener);
    };
  }

  private emit<K extends keyof MultiplayerListeners>(
    event: K,
    ...args: Parameters<NonNullable<MultiplayerListeners[K]>>
  ): void {
    for (const sub of this.subscribers) {
      const fn = sub[event] as ((...a: unknown[]) => void) | undefined;
      if (fn) fn(...args);
    }
  }

  private setConnectionState(next: ConnectionState): void {
    this.connState = next;
    this.emit('onConnectionChange', next);
  }

  getConnectionState(): ConnectionState {
    return this.connState;
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  connect(): void {
    if (typeof window === 'undefined') return;
    this.shouldStayConnected = true;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.setConnectionState('connecting');
    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.setConnectionState('connected');
      this.startPingLoop();
      if (this.lastRoomId && this.lastReconnectToken && this.lastPlayerId) {
        this.send({
          type: 'reconnect_room',
          roomId: this.lastRoomId,
          reconnectToken: this.lastReconnectToken,
          playerId: this.lastPlayerId,
        });
      }
    };

    ws.onmessage = (evt) => {
      let msg: ServerNetMessage;
      try {
        msg = JSON.parse(String(evt.data)) as ServerNetMessage;
      } catch {
        return;
      }
      this.handleMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.stopPingLoop();
      this.ws = null;
      this.setConnectionState('disconnected');
      if (this.shouldStayConnected) {
        this.reconnectTimer = setTimeout(() => {
          this.connect();
        }, 1600);
      }
    };

    ws.onerror = () => {
      // Handled via onclose reconnect
    };
  }

  disconnect(): void {
    this.shouldStayConnected = false;
    this.lastRoomId = null;
    this.lastReconnectToken = null;
    this.currentRoom = null;
    this.activeMatchStart = null;
    this.latestSnapshot = null;
    this.stopPingLoop();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.setConnectionState('disconnected');
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.send({type: 'ping', t: Date.now()});
    this.pingInterval = setInterval(() => {
      this.send({type: 'ping', t: Date.now()});
    }, 2500);
  }

  private stopPingLoop(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private handleMessage(msg: ServerNetMessage): void {
    switch (msg.type) {
      case 'pong': {
        this.pingMs = Math.max(1, Date.now() - msg.t);
        this.emit('onPingMs', this.pingMs);
        break;
      }
      case 'room_state': {
        this.currentRoom = msg.room;
        this.lastRoomId = msg.room.roomId;
        this.lastReconnectToken = msg.room.reconnectToken;
        this.emit('onRoomState', msg.room);
        break;
      }
      case 'quick_match_waiting': {
        this.emit('onQuickMatchWaiting', msg.waiting);
        break;
      }
      case 'match_start': {
        this.activeMatchStart = msg;
        this.latestSnapshot = null;
        this.emit('onMatchStart', msg);
        break;
      }
      case 'world_snapshot': {
        this.latestSnapshot = msg.snapshot;
        this.emit('onWorldSnapshot', msg.snapshot);
        break;
      }
      case 'match_over': {
        this.latestSnapshot = msg.snapshot;
        this.emit('onMatchOver', msg);
        break;
      }
      case 'room_closed': {
        this.currentRoom = null;
        this.lastRoomId = null;
        this.lastReconnectToken = null;
        this.emit('onRoomState', null);
        this.emit('onRoomClosed', msg.reason);
        break;
      }
      case 'error': {
        this.emit('onError', msg.message);
        break;
      }
    }
  }

  private send(msg: ClientNetMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      // ignore
    }
  }

  createRoom(opts: {
    playerId: string;
    name: string;
    roosterId: RoosterId;
    skinId: string;
    mapId: ArenaMapId;
  }): void {
    this.lastPlayerId = opts.playerId;
    this.connect();
    this.send({type: 'create_room', ...opts});
  }

  joinRoom(opts: {
    roomId: string;
    playerId: string;
    name: string;
    roosterId: RoosterId;
    skinId: string;
  }): void {
    this.lastPlayerId = opts.playerId;
    this.connect();
    this.send({type: 'join_room', ...opts});
  }

  quickMatch(opts: {
    playerId: string;
    name: string;
    roosterId: RoosterId;
    skinId: string;
    mapId: ArenaMapId;
  }): void {
    this.lastPlayerId = opts.playerId;
    this.connect();
    this.send({type: 'quick_match', ...opts});
  }

  cancelQuickMatch(): void {
    this.send({type: 'cancel_quick_match'});
  }

  selectHero(roosterId: RoosterId, skinId: string): void {
    this.send({type: 'select_hero', roosterId, skinId});
  }

  selectMap(mapId: ArenaMapId): void {
    this.send({type: 'select_map', mapId});
  }

  toggleReady(ready: boolean): void {
    this.send({type: 'toggle_ready', ready});
  }

  startMatch(): void {
    this.send({type: 'start_match'});
  }

  rematchRequest(): void {
    this.send({type: 'rematch_request'});
  }

  leaveRoom(): void {
    this.lastRoomId = null;
    this.lastReconnectToken = null;
    this.currentRoom = null;
    this.activeMatchStart = null;
    this.latestSnapshot = null;
    this.send({type: 'leave_room'});
    this.emit('onRoomState', null);
  }

  sendInput(payload: Omit<NetPlayerInputPayload, 'seq'>): void {
    this.inputSeq += 1;
    this.send({
      type: 'player_input',
      seq: this.inputSeq,
      ...payload,
    });
  }

  buyItem(itemId: EquipmentIconId): void {
    this.send({type: 'buy_item', itemId});
  }

  sellSlot(slotIndex: number): void {
    this.send({type: 'sell_slot', slotIndex});
  }

  upgradeSkill(slotIndex: number): void {
    this.send({type: 'upgrade_skill', slotIndex});
  }
}

export const multiplayerClient = new MultiplayerClient();
