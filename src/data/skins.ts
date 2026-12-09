import {ROOSTER_MAP} from './roosters';
import {RoosterDefinition, RoosterId, RoosterPalette} from '../types/game';

export interface RoosterSkinDef {
  id: string;
  roosterId: RoosterId;
  name: string;
  subtitle: string;
  cost: number;
  palette: RoosterPalette;
}

const ROOSTER_SKINS: Record<RoosterId, RoosterSkinDef[]> = {
  pyro: [
    {
      id: 'default',
      roosterId: 'pyro',
      name: 'Xích Hỏa Nguyên Bản',
      subtitle: 'Trang phục chiến binh lửa mặc định',
      cost: 0,
      palette: ROOSTER_MAP.pyro.palette,
    },
    {
      id: 'pyro_gold',
      roosterId: 'pyro',
      name: 'Phượng Hoàng Hoàng Kim',
      subtitle: 'Bộ giáp lông vàng rực rỡ ánh dương',
      cost: 450,
      palette: {
        body: '#D97706',
        belly: '#FEF3C7',
        wing: '#F59E0B',
        comb: '#EF4444',
        tail: '#FACC15',
        beak: '#FB923C',
        accent: '#FDE047',
        glow: 'rgba(250, 204, 21, 0.55)',
      },
    },
    {
      id: 'pyro_blueflame',
      roosterId: 'pyro',
      name: 'Thanh Hỏa Địa Ngục',
      subtitle: 'Ngọn lửa xanh lam nhiệt độ tối thượng',
      cost: 800,
      palette: {
        body: '#1E3A8A',
        belly: '#DBEAFE',
        wing: '#2563EB',
        comb: '#38BDF8',
        tail: '#06B6D4',
        beak: '#FACC15',
        accent: '#67E8F9',
        glow: 'rgba(56, 189, 248, 0.55)',
      },
    },
  ],
  volt: [
    {
      id: 'default',
      roosterId: 'volt',
      name: 'Sấm Chớp Nguyên Bản',
      subtitle: 'Trang phục sát thủ điện mặc định',
      cost: 0,
      palette: ROOSTER_MAP.volt.palette,
    },
    {
      id: 'volt_crimson',
      roosterId: 'volt',
      name: 'Huyết Lôi Cuồng Bạo',
      subtitle: 'Tia sét đỏ sẫm siêu tốc độ',
      cost: 450,
      palette: {
        body: '#9F1239',
        belly: '#FFE4E6',
        wing: '#E11D48',
        comb: '#FDE047',
        tail: '#FB7185',
        beak: '#F59E0B',
        accent: '#FDA4AF',
        glow: 'rgba(244, 63, 94, 0.5)',
      },
    },
    {
      id: 'volt_neon',
      roosterId: 'volt',
      name: 'Lôi Thần Tối Thượng',
      subtitle: 'Ánh hào quang tím điện tử',
      cost: 800,
      palette: {
        body: '#4C1D95',
        belly: '#EDE9FE',
        wing: '#7C3AED',
        comb: '#22D3EE',
        tail: '#A78BFA',
        beak: '#FDE047',
        accent: '#38BDF8',
        glow: 'rgba(139, 92, 246, 0.55)',
      },
    },
  ],
  iron: [
    {
      id: 'default',
      roosterId: 'iron',
      name: 'Thiết Giáp Nguyên Bản',
      subtitle: 'Giáp thép hạng nặng mặc định',
      cost: 0,
      palette: ROOSTER_MAP.iron.palette,
    },
    {
      id: 'iron_paladin',
      roosterId: 'iron',
      name: 'Thánh Kỵ Sĩ Bạch Kim',
      subtitle: 'Áo giáp trắng bạc viền vàng hoàng gia',
      cost: 450,
      palette: {
        body: '#CBD5E1',
        belly: '#F8FAFC',
        wing: '#94A3B8',
        comb: '#F59E0B',
        tail: '#64748B',
        beak: '#FBBF24',
        accent: '#FACC15',
        glow: 'rgba(250, 204, 21, 0.45)',
      },
    },
    {
      id: 'iron_obsidian',
      roosterId: 'iron',
      name: 'Chiến Thần Hắc Thiết',
      subtitle: 'Giáp đen dung nham bất khả xâm phạm',
      cost: 800,
      palette: {
        body: '#18181B',
        belly: '#3F3F46',
        wing: '#27272A',
        comb: '#EA580C',
        tail: '#DC2626',
        beak: '#F97316',
        accent: '#FB923C',
        glow: 'rgba(249, 115, 22, 0.5)',
      },
    },
  ],
  gale: [
    {
      id: 'default',
      roosterId: 'gale',
      name: 'Cuồng Phong Nguyên Bản',
      subtitle: 'Bộ lông ngọc bích mặc định',
      cost: 0,
      palette: ROOSTER_MAP.gale.palette,
    },
    {
      id: 'gale_sakura',
      roosterId: 'gale',
      name: 'Hoa Anh Đào Phi Vũ',
      subtitle: 'Cơn lốc cánh hoa anh đào thanh thoát',
      cost: 450,
      palette: {
        body: '#DB2777',
        belly: '#FCE7F3',
        wing: '#F472B6',
        comb: '#FDE047',
        tail: '#FB7185',
        beak: '#F59E0B',
        accent: '#FBCFE8',
        glow: 'rgba(244, 114, 182, 0.5)',
      },
    },
    {
      id: 'gale_celestial',
      roosterId: 'gale',
      name: 'Thiên Thanh Phong Thần',
      subtitle: 'Linh điểu bão tố bầu trời cao',
      cost: 800,
      palette: {
        body: '#0284C7',
        belly: '#E0F2FE',
        wing: '#38BDF8',
        comb: '#34D399',
        tail: '#7DD3FC',
        beak: '#FACC15',
        accent: '#A7F3D0',
        glow: 'rgba(56, 189, 248, 0.5)',
      },
    },
  ],
  shadow: [
    {
      id: 'default',
      roosterId: 'shadow',
      name: 'Bóng Đêm Nguyên Bản',
      subtitle: 'Áo choàng sát thủ mặc định',
      cost: 0,
      palette: ROOSTER_MAP.shadow.palette,
    },
    {
      id: 'shadow_ghost',
      roosterId: 'shadow',
      name: 'Bạch Ảnh U Minh',
      subtitle: 'Bóng ma trắng bạc thoắt ẩn thoắt hiện',
      cost: 450,
      palette: {
        body: '#E2E8F0',
        belly: '#FFFFFF',
        wing: '#94A3B8',
        comb: '#6366F1',
        tail: '#475569',
        beak: '#A78BFA',
        accent: '#38BDF8',
        glow: 'rgba(148, 163, 184, 0.5)',
      },
    },
    {
      id: 'shadow_bloodmoon',
      roosterId: 'shadow',
      name: 'Huyết Nguyệt Thích Khách',
      subtitle: 'Ánh trăng đỏ thẫm đoạt mệnh',
      cost: 800,
      palette: {
        body: '#3B0764',
        belly: '#F5D0FE',
        wing: '#7E22CE',
        comb: '#E11D48',
        tail: '#BE123C',
        beak: '#FB7185',
        accent: '#F43F5E',
        glow: 'rgba(225, 29, 72, 0.55)',
      },
    },
  ],
  solar: [
    {
      id: 'default',
      roosterId: 'solar',
      name: 'Thái Dương Nguyên Bản',
      subtitle: 'Bộ lông vương giả mặc định',
      cost: 0,
      palette: ROOSTER_MAP.solar.palette,
    },
    {
      id: 'solar_eclipse',
      roosterId: 'solar',
      name: 'Nhật Thực Thánh Quang',
      subtitle: 'Ánh sáng hoàng hôn tím vàng huyền bí',
      cost: 450,
      palette: {
        body: '#7C2D12',
        belly: '#FFEDD5',
        wing: '#EA580C',
        comb: '#A855F7',
        tail: '#F59E0B',
        beak: '#FACC15',
        accent: '#C084FC',
        glow: 'rgba(192, 132, 252, 0.5)',
      },
    },
    {
      id: 'solar_emperor',
      roosterId: 'solar',
      name: 'Chí Tôn Thiên Hoàng',
      subtitle: 'Ánh sáng tinh khiết tối thượng',
      cost: 800,
      palette: {
        body: '#FEF08A',
        belly: '#FFFFFF',
        wing: '#FACC15',
        comb: '#EF4444',
        tail: '#F97316',
        beak: '#EA580C',
        accent: '#FFFFFF',
        glow: 'rgba(253, 224, 71, 0.65)',
      },
    },
  ],
};

export function getRoosterSkins(roosterId: RoosterId): RoosterSkinDef[] {
  return ROOSTER_SKINS[roosterId] || ROOSTER_SKINS.pyro;
}

export function getSkinById(roosterId: RoosterId, skinId?: string): RoosterSkinDef {
  const list = getRoosterSkins(roosterId);
  return list.find((s) => s.id === skinId) || list[0];
}

export function getRoosterWithSkin(
  rooster: RoosterDefinition,
  skinId?: string
): RoosterDefinition {
  if (!skinId || skinId === 'default') return rooster;
  const skin = getSkinById(rooster.id, skinId);
  if (skin.id === 'default') return rooster;
  return {
    ...rooster,
    palette: skin.palette,
  };
}
