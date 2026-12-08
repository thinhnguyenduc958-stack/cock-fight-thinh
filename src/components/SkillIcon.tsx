import {
  CloudLightning,
  Crosshair,
  EyeOff,
  Feather,
  Flame,
  HeartPulse,
  Moon,
  Orbit,
  RefreshCw,
  Shield,
  Sparkles,
  Sun,
  Sword,
  Swords,
  Tornado,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import {CombatSkillId, SkillStatKey, SkillVisualIconId} from '../types/game';

export function CharacterSkillIcon({
  iconId,
  className = 'w-5 h-5',
}: {
  iconId: SkillVisualIconId;
  className?: string;
}) {
  switch (iconId) {
    // PYRO
    case 'claw_fire':
      return <Swords className={className} />;
    case 'fireball':
      return <Flame className={className} />;
    case 'flame_dash':
      return <Wind className={className} />;
    case 'meteor_rain':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M18 4L10 12" />
          <path d="M21 9L14 16" />
          <circle cx="8" cy="14" r="3.5" fill="currentColor" fillOpacity="0.25" />
          <circle cx="13" cy="18" r="2.5" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case 'dragon_flame':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 12h4l12-6-3 6 3 6-12-6H4z" fill="currentColor" fillOpacity="0.2" />
          <path d="M12 10l5-2M12 14l5 2" />
        </svg>
      );
    case 'phoenix_dive':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 3c2 4 6 5 9 4-2 4-5 6-9 6s-7-2-9-6c3 1 7 0 9-4z" fill="currentColor" fillOpacity="0.25" />
          <path d="M12 13v8M8 18l4 3 4-3" />
        </svg>
      );

    // VOLT
    case 'claw_volt':
      return <Swords className={className} />;
    case 'lightning_orb':
      return <Orbit className={className} />;
    case 'blink_volt':
      return <Zap className={className} />;
    case 'sky_thunder':
      return <CloudLightning className={className} />;
    case 'thunder_field':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="12" r="8.5" strokeDasharray="3 2" />
          <path d="M13 7l-3 5h4l-2 5" />
        </svg>
      );
    case 'thunder_god':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M13 2L5 13h6l-1 9 9-12h-6l0-8z" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );

    // GALE
    case 'claw_gale':
      return <Feather className={className} />;
    case 'wind_blade':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M5 19C7 10 13 5 20 4c-1 7-6 13-15 15z" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );
    case 'gale_dash':
      return <Wind className={className} />;
    case 'feather_barrage':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 12l15-6-5 6 5 6-15-6z" fill="currentColor" fillOpacity="0.2" />
          <path d="M10 12h9" />
        </svg>
      );
    case 'tornado':
      return <Tornado className={className} />;
    case 'tempest_god':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 7c5-3 11-3 16 0M6 12c4-2 8-2 12 0M8 17c3-1.5 5-1.5 8 0M12 20v-4" />
        </svg>
      );

    // SHADOW
    case 'claw_shadow':
      return <Sword className={className} />;
    case 'dark_orb':
      return <Moon className={className} />;
    case 'shadow_step':
      return <EyeOff className={className} />;
    case 'shadow_spear':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 20L20 4M13 4h7v7" />
          <path d="M15 9l-5 5" />
        </svg>
      );
    case 'shadow_clone':
      return <Users className={className} />;
    case 'eclipse':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="12" r="7.5" fill="currentColor" fillOpacity="0.22" />
          <path d="M15.5 6.5a6 6 0 1 0 2 9.5" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
      );

    // IRON
    case 'claw_iron':
      return <Swords className={className} />;
    case 'steel_cannon':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="9.5" cy="14.5" r="5" fill="currentColor" fillOpacity="0.25" />
          <path d="M13 11l7-7M17 4h3v3" />
        </svg>
      );
    case 'shield_charge':
      return <Shield className={className} />;
    case 'iron_fortress':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 3l8 3.5v6c0 4.5-3.4 7.7-8 9.5-4.6-1.8-8-5-8-9.5v-6L12 3z" fill="currentColor" fillOpacity="0.24" />
          <path d="M9 12h6M12 9v6" />
        </svg>
      );
    case 'earth_slam':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 4v8M8 9l4 3 4-3" />
          <path d="M3 17l4-2 5 3 5-3 4 2" />
          <path d="M5 20h14" />
        </svg>
      );
    case 'iron_emperor':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 9l4 4 4-6 4 6 4-4-2 9H6L4 9z" fill="currentColor" fillOpacity="0.24" />
          <path d="M6 21h12" />
        </svg>
      );

    // SOLAR
    case 'claw_solar':
      return <Sun className={className} />;
    case 'solar_orb':
      return <Sparkles className={className} />;
    case 'solar_step':
      return <Wind className={className} />;
    case 'solar_halo':
      return <HeartPulse className={className} />;
    case 'aurora_beam':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="6" cy="12" r="2.5" fill="currentColor" />
          <path d="M9 12h12M12 8l9 4-9 4" />
        </svg>
      );
    case 'sunbird_nova':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <circle cx="12" cy="12" r="4" fill="currentColor" fillOpacity="0.3" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
        </svg>
      );
  }
}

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
