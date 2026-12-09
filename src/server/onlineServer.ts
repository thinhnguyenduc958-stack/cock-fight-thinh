import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import {WebSocket, WebSocketServer} from 'ws';
import {createEmptySkillTree} from '../data/progression';
import {ARENA_MAPS, ARENA_TIERS, ROOSTER_MAP} from '../data/roosters';
import {ArenaWorld, createArenaWorld, InputState, stepArenaWorld} from '../game/engine';
import {buyEquipmentItem, sellEquipmentItem} from '../game/equipmentSystem';
import {upgradeInMatchSkillSlot} from '../game/levelSystem';
import {
  ClientNetMessage,
  NetFighterSnapshot,
  NetPlayerInputPayload,
  NetRole,
  NetRoomPlayer,
  NetRoomState,
  NetWorldSnapshot,
  ServerNetMessage,
} from '../game/netTypes';
import {spawnFloatingText} from '../game/vfxEngine';
import {EQUIPMENT_MAP} from '../data/equipment';
import {ArenaMapId, Fighter, RoosterId} from '../types/game';

interface ConnectedClient {
  ws: WebSocket;
  clientId: string;
  playerId: string;
  name: string;
  roosterId: RoosterId;
  skinId: string;
  roomId: string | null;
  role: NetRole | null;
}

interface PendingInputBuffer {
  moveX: number;
  moveY: number;
  normalAttackHeld: boolean;
  attackQueued: boolean;
  dodgeQueued: boolean;
  skillSlotsQueued: number[];
}

interface RoomSlot {
  role: NetRole;
  playerId: string;
  name: string;
  roosterId: RoosterId;
  skinId: string;
  ready: boolean;
  connected: boolean;
  reconnectToken: string;
  client: ConnectedClient | null;
  disconnectTimer: NodeJS.Timeout | null;
  inputBuffer: PendingInputBuffer;
}

interface OnlineRoom {
  roomId: string;
  mapId: ArenaMapId;
  status: 'WAITING' | 'COUNTDOWN' | 'FIGHTING' | 'FINISHED';
  countdownSec: number;
  slots: {
    player: RoomSlot | null;
    enemy: RoomSlot | null;
  };
  world: ArenaWorld | null;
  tickInterval: NodeJS.Timeout | null;
  lastTickMs: number;
  accumulator: number;
  snapshotSeq: number;
  ticksSinceSnapshot: number;
  disconnectNotice: string;
  createdAt: number;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FIXED_DT = 1 / 60;
const RECONNECT_GRACE_MS = 12000;

function createEmptyInputBuffer(): PendingInputBuffer {
  return {
    moveX: 0,
    moveY: 0,
    normalAttackHeld: false,
    attackQueued: false,
    dodgeQueued: false,
    skillSlotsQueued: [],
  };
}

function generateRoomCode(existing: Map<string, OnlineRoom>): string {
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function sanitizeName(raw: unknown, fallback = 'Chiến Kê'): string {
  const s = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ').slice(0, 22) : '';
  return s || fallback;
}

function sanitizeRooster(id: unknown): RoosterId {
  return typeof id === 'string' && ROOSTER_MAP[id as RoosterId] ? (id as RoosterId) : 'pyro';
}

function sanitizeMap(id: unknown): ArenaMapId {
  return typeof id === 'string' && ARENA_MAPS.some((m) => m.id === id)
    ? (id as ArenaMapId)
    : 'farm';
}

function serializeFighter(f: Fighter): NetFighterSnapshot {
  return {
    id: f.id,
    roosterId: f.rooster.id,
    skinId: f.skinId,
    x: Number(f.x.toFixed(2)),
    y: Number(f.y.toFixed(2)),
    angle: Number(f.angle.toFixed(4)),
    radius: f.radius,
    hp: Math.round(f.hp * 10) / 10,
    displayHp: Math.round(f.displayHp * 10) / 10,
    maxHp: f.maxHp,
    energy: Math.round(f.energy * 10) / 10,
    maxEnergy: f.maxEnergy,
    matchLevel: f.matchLevel,
    matchExp: f.matchExp,
    matchExpToNext: f.matchExpToNext,
    skillPoints: f.skillPoints,
    gold: f.gold,
    goldEarnedTotal: f.goldEarnedTotal,
    inventory: f.inventory.map((it) => ({...it})),
    computedStats: {...f.computedStats},
    passiveStacks: f.passiveStacks,
    passiveCharge: f.passiveCharge,
    passiveActiveTimer: f.passiveActiveTimer,
    normalAttackStep: f.normalAttackStep,
    attackActive: f.attackActive,
    attackCooldown: f.attackCooldown,
    attackCooldownMax: f.attackCooldownMax,
    dodgeCooldown: f.dodgeCooldown,
    dodgeCooldownMax: f.dodgeCooldownMax,
    dodgeTimer: f.dodgeTimer,
    dodgeDirX: f.dodgeDirX,
    dodgeDirY: f.dodgeDirY,
    dodgeCounterTimer: f.dodgeCounterTimer,
    skills: f.skills.map((s) => ({...s})),
    skillAnimTimer: f.skillAnimTimer,
    activeSkillName: f.activeSkillName,
    activeSkillBannerTimer: f.activeSkillBannerTimer,
    activeSkillBannerColor: f.activeSkillBannerColor,
    lastPurchasedItemName: f.lastPurchasedItemName,
    lastPurchasedBannerTimer: f.lastPurchasedBannerTimer,
    animState: f.animState,
    walkCycle: Number(f.walkCycle.toFixed(3)),
    comboCount: f.comboCount,
    comboChainLabel: f.comboChainLabel,
    dashTimer: f.dashTimer,
    dashLeaveFlameTrail: f.dashLeaveFlameTrail,
    windSpinTimer: f.windSpinTimer,
    windSpinDuration: f.windSpinDuration,
    spinAngle: Number(f.spinAngle.toFixed(3)),
    healingAuraTimer: f.healingAuraTimer,
    shieldTimer: f.shieldTimer,
    shieldMaxTimer: f.shieldMaxTimer,
    shieldHitTimer: f.shieldHitTimer,
    shieldHitAngle: f.shieldHitAngle,
    invulnerableTimer: f.invulnerableTimer,
    ccImmuneTimer: f.ccImmuneTimer,
    rootTimer: f.rootTimer,
    stunTimer: f.stunTimer,
    knockupZ: Number(f.knockupZ.toFixed(2)),
    stealthTimer: f.stealthTimer,
    inBush: f.inBush,
    bossBuffTimer: f.bossBuffTimer,
    hitFlashTimer: f.hitFlashTimer,
    hitFlashColor: f.hitFlashColor,
    recoilX: Number(f.recoilX.toFixed(2)),
    recoilY: Number(f.recoilY.toFixed(2)),
    squashTimer: f.squashTimer,
    castLockTimer: f.castLockTimer,
  };
}

function serializeWorldSnapshot(room: OnlineRoom): NetWorldSnapshot {
  const w = room.world!;
  room.snapshotSeq += 1;
  return {
    seq: room.snapshotSeq,
    serverTime: Date.now(),
    elapsedTime: Number(w.elapsedTime.toFixed(3)),
    countdownSec: Number(Math.max(0, room.countdownSec).toFixed(2)),
    phase: room.status === 'COUNTDOWN' ? 'COUNTDOWN' : room.status === 'FINISHED' ? 'FINISHED' : 'FIGHTING',
    mapId: w.mapId,
    player: serializeFighter(w.player),
    enemy: serializeFighter(w.enemy),
    boss: {...w.boss},
    bossRespawnTimer: Number(w.bossRespawnTimer.toFixed(2)),
    runes: w.runes.map((r) => ({...r})),
    obstacles: w.obstacles.map((o) => ({...o})),
    projectiles: w.projectiles.map((p) => ({...p})),
    hazardZones: w.hazardZones.map((hz) => ({...hz})),
    telegraphs: w.telegraphs.map((tg) => ({...tg})),
    clones: w.clones.map((c) => ({...c})),
    floatingTexts: w.floatingTexts.slice(-16).map((ft) => ({...ft})),
    slashes: w.slashes.slice(-10).map((sl) => ({...sl})),
    shockwaves: w.shockwaves.slice(-10).map((sw) => ({...sw})),
    lightningBolts: w.lightningBolts.slice(-6).map((lb) => ({
      ...lb,
      points: lb.points.map((pt) => ({...pt})),
      branches: lb.branches.map((br) => br.map((pt) => ({...pt}))),
    })),
    screenFlash: w.screenFlash ? {...w.screenFlash} : null,
    shakeTimer: w.shakeTimer,
    shakeIntensity: w.shakeIntensity,
    slowMoTimer: w.slowMoTimer,
    crowdExcitementTimer: w.crowdExcitementTimer,
    stats: {...w.stats},
    winner: w.winner,
    disconnectNotice: room.disconnectNotice || undefined,
  };
}

export async function startRoosterArenaServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  const rooms = new Map<string, OnlineRoom>();
  let quickMatchQueue: ConnectedClient[] = [];

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      queue: quickMatchQueue.length,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({noServer: true});
  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      pathname = '/';
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  function sendMsg(ws: WebSocket | null | undefined, msg: ServerNetMessage): void {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore closed socket errors
    }
  }

  function buildRoomState(room: OnlineRoom, forRole: NetRole, token: string): NetRoomState {
    const players: NetRoomPlayer[] = [];
    for (const slot of [room.slots.player, room.slots.enemy]) {
      if (!slot) continue;
      players.push({
        role: slot.role,
        playerId: slot.playerId,
        name: slot.name,
        roosterId: slot.roosterId,
        skinId: slot.skinId,
        ready: slot.ready,
        connected: slot.connected,
      });
    }
    return {
      roomId: room.roomId,
      mapId: room.mapId,
      status: room.status,
      countdownSec: room.countdownSec,
      players,
      yourRole: forRole,
      reconnectToken: token,
    };
  }

  function broadcastRoomState(room: OnlineRoom): void {
    for (const slot of [room.slots.player, room.slots.enemy]) {
      if (slot && slot.client) {
        sendMsg(slot.client.ws, {
          type: 'room_state',
          room: buildRoomState(room, slot.role, slot.reconnectToken),
        });
      }
    }
  }

  function stopRoomLoop(room: OnlineRoom): void {
    if (room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = null;
    }
  }

  function destroyRoom(roomId: string, reason?: string): void {
    const room = rooms.get(roomId);
    if (!room) return;
    stopRoomLoop(room);
    for (const slot of [room.slots.player, room.slots.enemy]) {
      if (!slot) continue;
      if (slot.disconnectTimer) {
        clearTimeout(slot.disconnectTimer);
        slot.disconnectTimer = null;
      }
      if (slot.client) {
        slot.client.roomId = null;
        slot.client.role = null;
        if (reason) {
          sendMsg(slot.client.ws, {type: 'room_closed', reason});
        }
      }
    }
    rooms.delete(roomId);
  }

  function broadcastSnapshot(room: OnlineRoom): void {
    if (!room.world) return;
    const snapshot = serializeWorldSnapshot(room);
    for (const slot of [room.slots.player, room.slots.enemy]) {
      if (slot?.client) {
        sendMsg(slot.client.ws, {type: 'world_snapshot', snapshot});
      }
    }
  }

  function finishRoomMatch(room: OnlineRoom, winner: NetRole, reason: 'ko' | 'disconnect'): void {
    if (room.status === 'FINISHED' || !room.world) return;
    room.world.winner = winner;
    room.status = 'FINISHED';
    stopRoomLoop(room);
    const snapshot = serializeWorldSnapshot(room);
    for (const slot of [room.slots.player, room.slots.enemy]) {
      if (slot?.client) {
        sendMsg(slot.client.ws, {
          type: 'match_over',
          winner,
          reason,
          snapshot,
        });
      }
      if (slot) {
        slot.ready = false;
      }
    }
  }

  function consumeSlotInput(slot: RoomSlot | null): InputState {
    if (!slot) {
      return {
        moveX: 0,
        moveY: 0,
        attackQueued: false,
        normalAttackHeld: false,
        dodgeQueued: false,
        skillSlotQueued: null,
        skillSlotsQueued: [],
      };
    }
    const buf = slot.inputBuffer;
    const queuedSkills = buf.skillSlotsQueued.length > 0 ? [...buf.skillSlotsQueued] : [];
    const input: InputState = {
      moveX: buf.moveX,
      moveY: buf.moveY,
      attackQueued: buf.attackQueued,
      normalAttackHeld: buf.normalAttackHeld,
      dodgeQueued: buf.dodgeQueued,
      skillSlotQueued: null,
      skillSlotsQueued: queuedSkills,
    };
    buf.attackQueued = false;
    buf.dodgeQueued = false;
    buf.skillSlotsQueued.length = 0;
    return input;
  }

  function startRoomMatch(room: OnlineRoom): void {
    const pSlot = room.slots.player;
    const eSlot = room.slots.enemy;
    if (!pSlot || !eSlot) return;

    stopRoomLoop(room);
    const pRooster = ROOSTER_MAP[pSlot.roosterId] || ROOSTER_MAP.pyro;
    const eRooster = ROOSTER_MAP[eSlot.roosterId] || ROOSTER_MAP.volt;
    const tier = ARENA_TIERS[1] || ARENA_TIERS[0];
    const world = createArenaWorld(
      pRooster,
      createEmptySkillTree(),
      undefined,
      eRooster,
      tier,
      'low',
      false,
      room.mapId,
      false,
      false,
      undefined,
      'ONLINE',
      'NORMAL'
    );
    world.player.skinId = pSlot.skinId;
    world.enemy.skinId = eSlot.skinId;
    pSlot.inputBuffer = createEmptyInputBuffer();
    eSlot.inputBuffer = createEmptyInputBuffer();

    room.world = world;
    room.status = 'COUNTDOWN';
    room.countdownSec = 2.4;
    room.snapshotSeq = 0;
    room.ticksSinceSnapshot = 0;
    room.disconnectNotice = '';
    room.lastTickMs = Date.now();
    room.accumulator = 0;

    for (const slot of [pSlot, eSlot]) {
      sendMsg(slot.client?.ws, {
        type: 'match_start',
        roomId: room.roomId,
        mapId: room.mapId,
        yourRole: slot.role,
        playerName: pSlot.name,
        enemyName: eSlot.name,
        playerRoosterId: pRooster.id,
        enemyRoosterId: eRooster.id,
        playerSkinId: pSlot.skinId,
        enemySkinId: eSlot.skinId,
      });
    }
    broadcastSnapshot(room);

    room.tickInterval = setInterval(() => {
      if (!room.world || room.status === 'FINISHED') {
        stopRoomLoop(room);
        return;
      }

      const now = Date.now();
      const frameDt = Math.min(0.1, Math.max(0.001, (now - room.lastTickMs) / 1000));
      room.lastTickMs = now;

      if (room.status === 'COUNTDOWN') {
        room.countdownSec -= frameDt;
        if (room.countdownSec <= 0) {
          room.countdownSec = 0;
          room.status = 'FIGHTING';
          broadcastSnapshot(room);
        } else {
          room.ticksSinceSnapshot += 1;
          if (room.ticksSinceSnapshot >= 4) {
            room.ticksSinceSnapshot = 0;
            broadcastSnapshot(room);
          }
        }
        return;
      }

      room.accumulator += frameDt;
      let steps = 0;
      while (room.accumulator >= FIXED_DT && steps < 4) {
        const p1In = consumeSlotInput(room.slots.player);
        const p2In = consumeSlotInput(room.slots.enemy);
        stepArenaWorld(room.world, p1In, FIXED_DT, p2In);
        room.accumulator -= FIXED_DT;
        steps += 1;
        if (room.world.winner) {
          finishRoomMatch(room, room.world.winner, 'ko');
          return;
        }
      }
      if (room.accumulator > FIXED_DT) {
        room.accumulator = FIXED_DT;
      }

      room.ticksSinceSnapshot += 1;
      if (room.ticksSinceSnapshot >= 2) {
        room.ticksSinceSnapshot = 0;
        broadcastSnapshot(room);
      }
    }, 16);
  }

  function removeFromQuickQueue(client: ConnectedClient): void {
    const before = quickMatchQueue.length;
    quickMatchQueue = quickMatchQueue.filter((c) => c !== client);
    if (quickMatchQueue.length !== before) {
      sendMsg(client.ws, {type: 'quick_match_waiting', waiting: false});
    }
  }

  function leaveCurrentRoom(client: ConnectedClient, explicitLeave: boolean): void {
    removeFromQuickQueue(client);
    if (!client.roomId || !client.role) return;
    const room = rooms.get(client.roomId);
    const role = client.role;
    client.roomId = null;
    client.role = null;
    if (!room) return;

    const slot = room.slots[role];
    if (!slot || slot.client !== client) return;
    slot.client = null;
    slot.connected = false;

    const otherRole: NetRole = role === 'player' ? 'enemy' : 'player';
    const otherSlot = room.slots[otherRole];

    if (explicitLeave || room.status === 'WAITING' || room.status === 'FINISHED') {
      if (room.status === 'COUNTDOWN' || room.status === 'FIGHTING') {
        if (otherSlot && otherSlot.connected) {
          finishRoomMatch(room, otherRole, 'disconnect');
        } else {
          destroyRoom(room.roomId);
        }
        return;
      }

      if (!otherSlot || !otherSlot.connected) {
        destroyRoom(room.roomId);
        return;
      }

      // If host left waiting room, promote guest to host
      if (role === 'player' && otherSlot) {
        otherSlot.role = 'player';
        otherSlot.ready = false;
        if (otherSlot.client) otherSlot.client.role = 'player';
        room.slots.player = otherSlot;
        room.slots.enemy = null;
      } else {
        room.slots[role] = null;
      }
      room.status = 'WAITING';
      broadcastRoomState(room);
      return;
    }

    // Unexpected disconnect mid-match: grant 12s reconnect window
    room.disconnectNotice = `${slot.name} mất kết nối. Đang chờ kết nối lại (12s)...`;
    broadcastSnapshot(room);
    if (slot.disconnectTimer) clearTimeout(slot.disconnectTimer);
    slot.disconnectTimer = setTimeout(() => {
      slot.disconnectTimer = null;
      if (!slot.connected && rooms.has(room.roomId)) {
        if (otherSlot && otherSlot.connected) {
          finishRoomMatch(room, otherRole, 'disconnect');
        } else {
          destroyRoom(room.roomId);
        }
      }
    }, RECONNECT_GRACE_MS);
  }

  function createSlot(role: NetRole, client: ConnectedClient): RoomSlot {
    return {
      role,
      playerId: client.playerId,
      name: client.name,
      roosterId: client.roosterId,
      skinId: client.skinId,
      ready: false,
      connected: true,
      reconnectToken: crypto.randomBytes(8).toString('hex'),
      client,
      disconnectTimer: null,
      inputBuffer: createEmptyInputBuffer(),
    };
  }

  wss.on('connection', (ws) => {
    const client: ConnectedClient = {
      ws,
      clientId: crypto.randomBytes(6).toString('hex'),
      playerId: '',
      name: 'Chiến Kê',
      roosterId: 'pyro',
      skinId: 'default',
      roomId: null,
      role: null,
    };

    ws.on('message', (raw) => {
      let msg: ClientNetMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientNetMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'ping': {
          sendMsg(ws, {type: 'pong', t: msg.t, serverTime: Date.now()});
          return;
        }
        case 'create_room': {
          leaveCurrentRoom(client, true);
          client.playerId = sanitizeName(msg.playerId, client.clientId);
          client.name = sanitizeName(msg.name, 'Chủ Phòng');
          client.roosterId = sanitizeRooster(msg.roosterId);
          client.skinId = typeof msg.skinId === 'string' ? msg.skinId : 'default';

          const roomId = generateRoomCode(rooms);
          const room: OnlineRoom = {
            roomId,
            mapId: sanitizeMap(msg.mapId),
            status: 'WAITING',
            countdownSec: 2.4,
            slots: {
              player: createSlot('player', client),
              enemy: null,
            },
            world: null,
            tickInterval: null,
            lastTickMs: Date.now(),
            accumulator: 0,
            snapshotSeq: 0,
            ticksSinceSnapshot: 0,
            disconnectNotice: '',
            createdAt: Date.now(),
          };
          rooms.set(roomId, room);
          client.roomId = roomId;
          client.role = 'player';
          broadcastRoomState(room);
          return;
        }
        case 'join_room': {
          const code = typeof msg.roomId === 'string' ? msg.roomId.trim().toUpperCase() : '';
          const room = rooms.get(code);
          if (!room) {
            sendMsg(ws, {type: 'error', message: `Không tìm thấy phòng "${code}".`});
            return;
          }
          if (room.status !== 'WAITING') {
            sendMsg(ws, {type: 'error', message: 'Phòng này đang trong trận đấu.'});
            return;
          }
          if (room.slots.enemy) {
            sendMsg(ws, {type: 'error', message: 'Phòng đã đủ 2 người chơi.'});
            return;
          }

          leaveCurrentRoom(client, true);
          client.playerId = sanitizeName(msg.playerId, client.clientId);
          client.name = sanitizeName(msg.name, 'Khách Thách Đấu');
          client.roosterId = sanitizeRooster(msg.roosterId);
          client.skinId = typeof msg.skinId === 'string' ? msg.skinId : 'default';

          room.slots.enemy = createSlot('enemy', client);
          client.roomId = room.roomId;
          client.role = 'enemy';
          broadcastRoomState(room);
          return;
        }
        case 'quick_match': {
          leaveCurrentRoom(client, true);
          client.playerId = sanitizeName(msg.playerId, client.clientId);
          client.name = sanitizeName(msg.name, 'Chiến Kê');
          client.roosterId = sanitizeRooster(msg.roosterId);
          client.skinId = typeof msg.skinId === 'string' ? msg.skinId : 'default';

          quickMatchQueue = quickMatchQueue.filter(
            (c) => c.ws.readyState === WebSocket.OPEN && c !== client && c.playerId !== client.playerId
          );

          const opponent = quickMatchQueue.shift();
          if (!opponent) {
            quickMatchQueue.push(client);
            sendMsg(ws, {type: 'quick_match_waiting', waiting: true});
            return;
          }

          sendMsg(opponent.ws, {type: 'quick_match_waiting', waiting: false});
          sendMsg(client.ws, {type: 'quick_match_waiting', waiting: false});

          const roomId = generateRoomCode(rooms);
          const room: OnlineRoom = {
            roomId,
            mapId: sanitizeMap(msg.mapId),
            status: 'WAITING',
            countdownSec: 2.4,
            slots: {
              player: createSlot('player', opponent),
              enemy: createSlot('enemy', client),
            },
            world: null,
            tickInterval: null,
            lastTickMs: Date.now(),
            accumulator: 0,
            snapshotSeq: 0,
            ticksSinceSnapshot: 0,
            disconnectNotice: '',
            createdAt: Date.now(),
          };
          rooms.set(roomId, room);
          opponent.roomId = roomId;
          opponent.role = 'player';
          client.roomId = roomId;
          client.role = 'enemy';
          broadcastRoomState(room);
          return;
        }
        case 'cancel_quick_match': {
          removeFromQuickQueue(client);
          return;
        }
        case 'reconnect_room': {
          const room = rooms.get((msg.roomId || '').trim().toUpperCase());
          if (!room) {
            sendMsg(ws, {type: 'room_closed', reason: 'Phòng đấu đã đóng.'});
            return;
          }
          const matchedSlot =
            [room.slots.player, room.slots.enemy].find(
              (s) => s && s.reconnectToken === msg.reconnectToken
            ) || null;
          if (!matchedSlot) {
            sendMsg(ws, {type: 'error', message: 'Phiên kết nối lại không hợp lệ.'});
            return;
          }
          if (matchedSlot.disconnectTimer) {
            clearTimeout(matchedSlot.disconnectTimer);
            matchedSlot.disconnectTimer = null;
          }
          matchedSlot.client = client;
          matchedSlot.connected = true;
          client.roomId = room.roomId;
          client.role = matchedSlot.role;
          client.playerId = matchedSlot.playerId;
          client.name = matchedSlot.name;
          client.roosterId = matchedSlot.roosterId;
          client.skinId = matchedSlot.skinId;
          room.disconnectNotice = '';
          broadcastRoomState(room);
          if (room.world) {
            broadcastSnapshot(room);
          }
          return;
        }
        case 'select_hero': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'WAITING') return;
          const slot = room.slots[client.role];
          if (!slot) return;
          slot.roosterId = sanitizeRooster(msg.roosterId);
          slot.skinId = typeof msg.skinId === 'string' ? msg.skinId : 'default';
          client.roosterId = slot.roosterId;
          client.skinId = slot.skinId;
          broadcastRoomState(room);
          return;
        }
        case 'select_map': {
          if (!client.roomId || client.role !== 'player') return;
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'WAITING') return;
          room.mapId = sanitizeMap(msg.mapId);
          broadcastRoomState(room);
          return;
        }
        case 'toggle_ready': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'WAITING') return;
          const slot = room.slots[client.role];
          if (!slot) return;
          slot.ready = Boolean(msg.ready);
          broadcastRoomState(room);
          if (room.slots.player?.ready && room.slots.enemy?.ready) {
            startRoomMatch(room);
          }
          return;
        }
        case 'start_match': {
          if (!client.roomId || client.role !== 'player') return;
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'WAITING') return;
          if (!room.slots.player || !room.slots.enemy) {
            sendMsg(ws, {type: 'error', message: 'Cần 2 người chơi trong phòng để bắt đầu.'});
            return;
          }
          if (!room.slots.enemy.ready) {
            sendMsg(ws, {type: 'error', message: 'Đối thủ chưa sẵn sàng!'});
            return;
          }
          startRoomMatch(room);
          return;
        }
        case 'rematch_request': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'FINISHED') return;
          const slot = room.slots[client.role];
          if (!slot) return;
          slot.ready = true;
          room.status = 'WAITING';
          room.world = null;
          broadcastRoomState(room);
          return;
        }
        case 'leave_room': {
          leaveCurrentRoom(client, true);
          return;
        }
        case 'player_input': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || room.status !== 'FIGHTING') return;
          const slot = room.slots[client.role];
          if (!slot) return;
          const payload = msg as NetPlayerInputPayload;
          const mx = Number.isFinite(payload.moveX) ? Math.max(-1, Math.min(1, payload.moveX)) : 0;
          const my = Number.isFinite(payload.moveY) ? Math.max(-1, Math.min(1, payload.moveY)) : 0;
          slot.inputBuffer.moveX = mx;
          slot.inputBuffer.moveY = my;
          slot.inputBuffer.normalAttackHeld = Boolean(payload.normalAttackHeld);
          if (payload.attackQueued) slot.inputBuffer.attackQueued = true;
          if (payload.dodgeQueued) slot.inputBuffer.dodgeQueued = true;
          if (Array.isArray(payload.skillSlotsQueued)) {
            for (const idx of payload.skillSlotsQueued) {
              if (Number.isInteger(idx) && idx >= 0 && idx < 6) {
                slot.inputBuffer.skillSlotsQueued.push(idx);
              }
            }
          }
          return;
        }
        case 'buy_item': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || !room.world || room.status !== 'FIGHTING') return;
          const fighter = client.role === 'player' ? room.world.player : room.world.enemy;
          const res = buyEquipmentItem(fighter, msg.itemId, room.world.elapsedTime);
          if (res.ok) {
            const def = EQUIPMENT_MAP[msg.itemId];
            if (def) {
              spawnFloatingText(room.world, fighter.x, fighter.y - 28, `+${def.name}`, '#FACC15', 1.02);
            }
            broadcastSnapshot(room);
          }
          return;
        }
        case 'sell_slot': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || !room.world || room.status !== 'FIGHTING') return;
          const fighter = client.role === 'player' ? room.world.player : room.world.enemy;
          const res = sellEquipmentItem(fighter, msg.slotIndex);
          if (res.ok) {
            broadcastSnapshot(room);
          }
          return;
        }
        case 'upgrade_skill': {
          if (!client.roomId || !client.role) return;
          const room = rooms.get(client.roomId);
          if (!room || !room.world || room.status !== 'FIGHTING') return;
          const fighter = client.role === 'player' ? room.world.player : room.world.enemy;
          if (upgradeInMatchSkillSlot(room.world, fighter, msg.slotIndex)) {
            broadcastSnapshot(room);
          }
          return;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(client, false);
    });
  });

  // Periodic stale waiting-room cleanup (30 min idle)
  setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [id, room] of rooms.entries()) {
      if (room.status === 'WAITING' && room.createdAt < cutoff) {
        const anyoneConnected = Boolean(room.slots.player?.connected || room.slots.enemy?.connected);
        if (!anyoneConnected) destroyRoom(id);
      }
    }
  }, 60_000);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get(/^\/(?!api\/|ws).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'rooster-disable-hmr-client-ws',
          transform(code, id) {
            if (id.replace(/\\/g, '/').endsWith('/vite/dist/client/client.mjs')) {
              return code.replace(
                /createConnection:\s*\(\)\s*=>\s*new WebSocket\([^)]*\)/g,
                'createConnection: () => ({ addEventListener() {}, removeEventListener() {}, send() {}, close() {}, readyState: 1, OPEN: 1 })'
              );
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Rooster Arena server listening on http://0.0.0.0:${port}`);
  });
}
