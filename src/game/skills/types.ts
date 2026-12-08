import {
  CharacterSkillDef,
  Fighter,
  HazardZone,
  Projectile,
  ShadowClone,
  TelegraphEffect,
} from '../../types/game';
import {VfxWorld} from '../vfxEngine';

export interface SkillExecutionContext {
  world: VfxWorld & {
    player: Fighter;
    enemy: Fighter;
    projectiles: Projectile[];
    hazardZones: HazardZone[];
    telegraphs: TelegraphEffect[];
    clones: ShadowClone[];
    arenaCenterX: number;
    arenaCenterY: number;
    arenaRadius: number;
    nextEntityId: number;
  };
  actor: Fighter;
  target: Fighter;
  skill: CharacterSkillDef;
  rankScale: number;
  applyDamage: (
    attacker: Fighter,
    defender: Fighter,
    rawDamage: number,
    knockback: number,
    actionTag: string,
    isSkill: boolean,
    forceCrit?: boolean,
    stunDuration?: number,
    slowDuration?: number
  ) => boolean;
  applyHeal: (actor: Fighter, amount: number) => void;
  spawnProjectile: (opts: Omit<Projectile, 'id' | 'prevX' | 'prevY' | 'hasHit' | 'trailTimer'>) => void;
  spawnHazardZone: (opts: Omit<HazardZone, 'id' | 'tickTimer'>) => void;
  spawnTelegraph: (opts: Omit<TelegraphEffect, 'id'>) => void;
  spawnClone: (opts: Omit<ShadowClone, 'id' | 'prevX' | 'prevY'>) => void;
  playSkillSfx: (kind: string) => void;
}

export interface CharacterSkillModule {
  defs: [
    CharacterSkillDef,
    CharacterSkillDef,
    CharacterSkillDef,
    CharacterSkillDef,
    CharacterSkillDef,
    CharacterSkillDef,
  ];
  execute: (ctx: SkillExecutionContext) => void;
}
