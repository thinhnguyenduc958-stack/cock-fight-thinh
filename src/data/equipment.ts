import {
  BuildArchetypeId,
  EquipmentCategory,
  EquipmentDef,
  EquipmentIconId,
  RoosterId,
  SuggestedBuildDef,
} from '../types/game';

export const MAX_INVENTORY_SLOTS = 6;
export const SELL_REFUND_RATE = 0.7;

export const EQUIPMENT_CATEGORIES: {id: EquipmentCategory; label: string}[] = [
  {id: 'all', label: 'TẤT CẢ'},
  {id: 'attack', label: 'CÔNG KÍCH'},
  {id: 'defense', label: 'PHÒNG THỦ'},
  {id: 'speed', label: 'TỐC ĐỘ'},
  {id: 'lifesteal', label: 'HÚT MÁU'},
  {id: 'special', label: 'ĐẶC BIỆT'},
];

export const EQUIPMENT_ITEMS: EquipmentDef[] = [
  // ======================== CÔNG KÍCH (5) ========================
  {
    id: 'kiem_cuong_phong',
    name: 'Kiếm Cuồng Phong',
    category: 'attack',
    price: 520,
    tier: 2,
    accentColor: '#F97316',
    stats: {
      attack: 35,
      attackSpeedPct: 0.05,
    },
    description: 'Thanh kiếm rèn gió xoáy giúp chiến kê chém nhanh và tăng lực công kích rõ rệt.',
    statBadges: ['+35 Sát thương', '+5% Tốc độ đánh'],
  },
  {
    id: 'riu_hoa_long',
    name: 'Rìu Hỏa Long',
    category: 'attack',
    price: 840,
    tier: 3,
    accentColor: '#EF4444',
    stats: {
      attack: 55,
      skillDamagePct: 0.16,
    },
    passiveName: 'Long Diệm',
    passiveDesc: 'Tăng 16% sát thương gây ra từ toàn bộ kỹ năng chiến đấu.',
    description: 'Chiến rìu rực cháy sức mạnh hỏa long, khuếch đại uy lực tuyệt kỹ.',
    statBadges: ['+55 Sát thương', '+16% Sát thương kỹ năng'],
  },
  {
    id: 'thuong_xuyen_giap',
    name: 'Thương Xuyên Giáp',
    category: 'attack',
    price: 680,
    tier: 2,
    accentColor: '#F59E0B',
    stats: {
      attack: 40,
      armorPenPct: 0.15,
    },
    description: 'Ngọn thương thép sắc bén xuyên thẳng qua lớp giáp dày của đối thủ.',
    statBadges: ['+40 Sát thương', '+15% Xuyên giáp'],
  },
  {
    id: 'song_dao_toc_chien',
    name: 'Song Đao Tốc Chiến',
    category: 'attack',
    price: 640,
    tier: 2,
    accentColor: '#FB923C',
    stats: {
      attack: 25,
      attackSpeedPct: 0.2,
    },
    description: 'Cặp song đao gọn nhẹ giúp tung đòn đánh thường liên hoàn cực nhanh.',
    statBadges: ['+25 Sát thương', '+20% Tốc độ đánh'],
  },
  {
    id: 'cung_sam_set',
    name: 'Cung Sấm Sét',
    category: 'attack',
    price: 790,
    tier: 3,
    accentColor: '#38BDF8',
    stats: {
      attack: 30,
      critPct: 0.15,
    },
    passiveName: 'Lôi Tiễn',
    passiveDesc: '28% xác suất khi đánh trúng giáng thêm tia sét gây 34 sát thương điện (hồi 1.2s).',
    description: 'Cây cung tích điện giáng tia sét phụ trợ sau những đòn chí mạng.',
    statBadges: ['+30 Sát thương', '+15% Chí mạng', 'Sát thương điện'],
  },

  // ======================== PHÒNG THỦ (5) ========================
  {
    id: 'giap_thien_thach',
    name: 'Giáp Thiên Thạch',
    category: 'defense',
    price: 560,
    tier: 2,
    accentColor: '#64748B',
    stats: {
      hp: 300,
      armor: 25,
    },
    description: 'Bộ giáp đá thiên thạch cứng cáp gia tăng sinh lực và sức chống chịu.',
    statBadges: ['+300 HP', '+25 Giáp'],
  },
  {
    id: 'khien_ho_menh',
    name: 'Khiên Hộ Mệnh',
    category: 'defense',
    price: 720,
    tier: 3,
    accentColor: '#3B82F6',
    stats: {
      hp: 450,
      damageReductionPct: 0.1,
    },
    passiveName: 'Kiên Cố',
    passiveDesc: 'Giảm 10% tổng sát thương nhận vào từ mọi nguồn.',
    description: 'Chiếc khiên thánh bảo hộ chiến kê đứng vững trước bão chiêu thức.',
    statBadges: ['+450 HP', '-10% Sát thương nhận'],
  },
  {
    id: 'ao_choang_bat_diet',
    name: 'Áo Choàng Bất Diệt',
    category: 'defense',
    price: 760,
    tier: 3,
    accentColor: '#60A5FA',
    stats: {
      hp: 250,
    },
    passiveName: 'Hộ Thuẫn Bất Diệt',
    passiveDesc: 'Khi HP dưới 35%, tự động bật khiên giảm 55% sát thương trong 3.0s (hồi 28s).',
    description: 'Áo choàng huyền bí tự kích hoạt lớp khiên cứu nguy khi sinh lực xuống thấp.',
    statBadges: ['+250 HP', 'Khiên tự động khi HP thấp'],
  },
  {
    id: 'giap_gai',
    name: 'Giáp Gai',
    category: 'defense',
    price: 670,
    tier: 2,
    accentColor: '#94A3B8',
    stats: {
      hp: 200,
      armor: 30,
      reflectPct: 0.18,
    },
    passiveName: 'Phản Chấn',
    passiveDesc: 'Phản lại 18% sát thương nhận vào lên kẻ tấn công (tối đa 32 mỗi nhịp).',
    description: 'Bộ giáp phủ gai nhọn trừng phạt những chiến kê lao vào cận chiến.',
    statBadges: ['+200 HP', '+30 Giáp', 'Phản 18% sát thương'],
  },
  {
    id: 'mu_khang_phep',
    name: 'Mũ Kháng Phép',
    category: 'defense',
    price: 620,
    tier: 2,
    accentColor: '#818CF8',
    stats: {
      hp: 250,
      magicResistPct: 0.3,
    },
    passiveName: 'Trấn Tĩnh',
    passiveDesc: 'Kháng 30% thời gian choáng/làm chậm và giảm 14% sát thương từ tuyệt kỹ.',
    description: 'Chiếc mũ bùa chú giúp kháng hiệu ứng khống chế và đòn năng lượng.',
    statBadges: ['+250 HP', '+30% Kháng hiệu ứng NL'],
  },

  // ======================== TỐC ĐỘ (3) ========================
  {
    id: 'giay_cuong_phong',
    name: 'Giày Cuồng Phong',
    category: 'speed',
    price: 380,
    tier: 1,
    accentColor: '#10B981',
    stats: {
      moveSpeedPct: 0.15,
    },
    description: 'Đôi hài gió nhẹ bẫng tăng tốc độ di chuyển vượt trội trên toàn đấu trường.',
    statBadges: ['+15% Tốc độ di chuyển'],
  },
  {
    id: 'giay_than_toc',
    name: 'Giày Thần Tốc',
    category: 'speed',
    price: 440,
    tier: 1,
    accentColor: '#22C55E',
    stats: {
      moveSpeedPct: 0.1,
      attackSpeedPct: 0.1,
    },
    description: 'Kết hợp di chuyển linh hoạt và nhịp ra đòn chuẩn xác.',
    statBadges: ['+10% Tốc độ di chuyển', '+10% Tốc độ đánh'],
  },
  {
    id: 'giay_anh_bo',
    name: 'Giày Ảnh Bộ',
    category: 'speed',
    price: 480,
    tier: 2,
    accentColor: '#06B6D4',
    stats: {
      moveSpeedPct: 0.12,
    },
    passiveName: 'Ảnh Bộ',
    passiveDesc: 'Tăng tốc chạy trong 1.5s ngay sau khi né đòn để phản công hoặc rút lui.',
    description: 'Đôi giày ảo ảnh giúp chiến kê cơ động biến hóa sau mỗi pha né đòn.',
    statBadges: ['+12% Tốc độ di chuyển', 'Tăng tốc sau khi né'],
  },

  // ======================== HÚT MÁU (2) ========================
  {
    id: 'huyet_kiem',
    name: 'Huyết Kiếm',
    category: 'lifesteal',
    price: 740,
    tier: 3,
    accentColor: '#E11D48',
    stats: {
      attack: 35,
      lifestealPct: 0.12,
    },
    passiveName: 'Khát Máu',
    passiveDesc: 'Hồi sinh lực bằng 12% sát thương thực tế gây lên đối thủ.',
    description: 'Thanh huyết kiếm giúp chiến kê càng giao tranh càng bền bỉ.',
    statBadges: ['+35 Sát thương', '+12% Hút máu'],
  },
  {
    id: 'luoi_hai_linh_hon',
    name: 'Lưỡi Hái Linh Hồn',
    category: 'lifesteal',
    price: 710,
    tier: 3,
    accentColor: '#A855F7',
    stats: {
      attack: 25,
      lifestealPct: 0.1,
    },
    passiveName: 'Thu Hồn',
    passiveDesc: 'Hồi 10% hút máu và nhận thêm +7 năng lượng mỗi khi gây sát thương (hồi 0.5s).',
    description: 'Vũ khí ma pháp duy trì cả máu lẫn nội năng trong các pha đấu kéo dài.',
    statBadges: ['+25 Sát thương', '+10% Hút máu', 'Hồi NL khi đánh'],
  },

  // ======================== ĐẶC BIỆT (5) ========================
  {
    id: 'dong_ho_ma_thuat',
    name: 'Đồng Hồ Ma Thuật',
    category: 'special',
    price: 540,
    tier: 2,
    accentColor: '#14B8A6',
    stats: {
      cdrPct: 0.15,
    },
    description: 'Cổ vật điều chỉnh thời gian rút ngắn hồi chiêu toàn bộ kỹ năng.',
    statBadges: ['+15% Giảm hồi chiêu'],
  },
  {
    id: 'qua_cau_nang_luong',
    name: 'Quả Cầu Năng Lượng',
    category: 'special',
    price: 580,
    tier: 2,
    accentColor: '#0EA5E9',
    stats: {
      energy: 250,
      energyRegen: 2.5,
      cdrPct: 0.1,
    },
    description: 'Mở rộng bể nội năng khổng lồ giúp tung liên hoàn kỹ năng không bị hụt hơi.',
    statBadges: ['+250 Năng lượng', '+10% Giảm hồi chiêu', '+2.5 NL/s'],
  },
  {
    id: 'ngoc_chi_mang',
    name: 'Ngọc Chí Mạng',
    category: 'special',
    price: 590,
    tier: 2,
    accentColor: '#FACC15',
    stats: {
      critPct: 0.2,
    },
    description: 'Viên ngọc hội tụ tinh hoa bạo kích đẩy mạnh xác suất tung đòn chí mạng.',
    statBadges: ['+20% Chí mạng'],
  },
  {
    id: 'linh_thach_huy_diet',
    name: 'Linh Thạch Hủy Diệt',
    category: 'special',
    price: 820,
    tier: 3,
    accentColor: '#EC4899',
    stats: {
      armorPenPct: 0.2,
      flatSkillDamage: 25,
    },
    passiveName: 'Phá Giáp Kỹ Năng',
    passiveDesc: 'Cộng thêm 25 sát thương kỹ năng gốc và xuyên qua 20% giáp đối phương.',
    description: 'Linh thạch cổ đại chuyên trị những đối thủ lên nhiều giáp phòng thủ.',
    statBadges: ['+20% Xuyên giáp', '+25 ST kỹ năng'],
  },
  {
    id: 'phuong_hoang_tai_sinh',
    name: 'Phượng Hoàng Tái Sinh',
    category: 'special',
    price: 1080,
    tier: 3,
    accentColor: '#F59E0B',
    stats: {
      hp: 300,
    },
    passiveName: 'Niết Bàn Tái Sinh',
    passiveDesc: 'Khi bị hạ gục, hồi sinh với 42% HP và 50% năng lượng, bất tử 1.0s (hồi rất dài: 95s).',
    description: 'Thánh vật tối thượng mang lại cơ hội lật kèo nghẹt thở trong trận chiến sinh tử.',
    statBadges: ['+300 HP', 'Hồi sinh 1 lần (CD 95s)'],
  },
];

export const EQUIPMENT_MAP: Record<EquipmentIconId, EquipmentDef> = EQUIPMENT_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<EquipmentIconId, EquipmentDef>
);

export const SUGGESTED_BUILDS: Record<BuildArchetypeId, SuggestedBuildDef> = {
  assassin: {
    id: 'assassin',
    name: 'Sát Thủ',
    roleLabel: 'Dồn Sát Thương & Chí Mạng',
    summary: 'Tập trung công kích, xuyên giáp và tỷ lệ chí mạng để hạ gục đối thủ chớp nhoáng.',
    accentColor: '#EC4899',
    itemIds: [
      'giay_anh_bo',
      'kiem_cuong_phong',
      'ngoc_chi_mang',
      'thuong_xuyen_giap',
      'riu_hoa_long',
      'linh_thach_huy_diet',
    ],
  },
  fighter: {
    id: 'fighter',
    name: 'Đấu Sĩ',
    roleLabel: 'Cân Bằng Công & Thủ',
    summary: 'Phối hợp sát thương kỹ năng với giáp trụ và hồi sinh để làm chủ mọi kèo cận chiến.',
    accentColor: '#F97316',
    itemIds: [
      'giay_cuong_phong',
      'kiem_cuong_phong',
      'giap_thien_thach',
      'riu_hoa_long',
      'huyet_kiem',
      'phuong_hoang_tai_sinh',
    ],
  },
  tank: {
    id: 'tank',
    name: 'Đỡ Đòn',
    roleLabel: 'Sinh Lực Cao & Giảm Sát Thương',
    summary: 'Tối đa hóa HP, giáp phản đòn và khiên bảo vệ để áp sát bền bỉ.',
    accentColor: '#3B82F6',
    itemIds: [
      'giay_cuong_phong',
      'giap_thien_thach',
      'khien_ho_menh',
      'giap_gai',
      'ao_choang_bat_diet',
      'phuong_hoang_tai_sinh',
    ],
  },
  swift: {
    id: 'swift',
    name: 'Tốc Chiến',
    roleLabel: 'Tốc Độ Đánh & Cơ Động',
    summary: 'Liên tục thả diều, dồn đánh thường kèm sét và hồi chiêu nhanh chóng.',
    accentColor: '#10B981',
    itemIds: [
      'giay_than_toc',
      'song_dao_toc_chien',
      'cung_sam_set',
      'dong_ho_ma_thuat',
      'thuong_xuyen_giap',
      'huyet_kiem',
    ],
  },
  sustain: {
    id: 'sustain',
    name: 'Hồi Phục',
    roleLabel: 'Hút Máu & Trường Tồn',
    summary: 'Duy trì lượng máu và nội năng dồi dào, áp đảo trong các trận đấu kéo dài.',
    accentColor: '#A855F7',
    itemIds: [
      'giay_anh_bo',
      'huyet_kiem',
      'luoi_hai_linh_hon',
      'qua_cau_nang_luong',
      'ao_choang_bat_diet',
      'phuong_hoang_tai_sinh',
    ],
  },
};

export const SUGGESTED_BUILD_LIST: SuggestedBuildDef[] = Object.values(SUGGESTED_BUILDS);

export const ROOSTER_RECOMMENDED_BUILD: Record<RoosterId, BuildArchetypeId> = {
  pyro: 'fighter',
  volt: 'swift',
  iron: 'tank',
  gale: 'swift',
  shadow: 'assassin',
  solar: 'sustain',
};
