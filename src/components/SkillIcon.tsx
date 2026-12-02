import {
  Crosshair,
  Flame,
  HeartPulse,
  RefreshCw,
  Shield,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import {CombatSkillId, SkillStatKey} from '../types/game';

export function CombatSkillIcon({
  skillId,
  className = 'w-6 h-6',
}: {
  skillId: CombatSkillId;
  className?: string;
}) {
  switch (skillId) {
    case 'FIRE_DASH':
      return <Flame className={className} />;
    case 'THUNDER_STRIKE':
      return <Zap className={className} />;
    case 'IRON_SHIELD':
      return <Shield className={className} />;
    case 'WIND_SPIN':
      return <Wind className={className} />;
    case 'HEALING_AURA':
      return <HeartPulse className={className} />;
  }
}

export function SkillStatIcon({
  stat,
  className = 'w-5 h-5',
}: {
  stat: SkillStatKey;
  className?: string;
}) {
  switch (stat) {
    case 'attack':
      return <Swords className={className} />;
    case 'defense':
      return <Shield className={className} />;
    case 'speed':
      return <Wind className={className} />;
    case 'stamina':
      return <Zap className={className} />;
    case 'critical':
      return <Crosshair className={className} />;
    case 'recovery':
      return <RefreshCw className={className} />;
  }
}
