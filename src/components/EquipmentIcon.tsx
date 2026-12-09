import React from 'react';
import {EquipmentIconId} from '../types/game';

interface Props {
  iconId: EquipmentIconId;
  className?: string;
}

export const EquipmentIcon: React.FC<Props> = ({iconId, className = 'w-7 h-7'}) => {
  switch (iconId) {
    case 'kiem_cuong_phong':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M6 26L11 21M10 18L14 22" stroke="#FDBA74" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M12 20L25 5L27 7L14 22Z" fill="#FEF08A" stroke="#F97316" strokeWidth="1.6" />
          <path d="M7 13C11 9 18 10 21 7" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          <path d="M13 25C17 22 22 20 25 16" stroke="#F97316" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'riu_hoa_long':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M8 26L22 8" stroke="#78350F" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M15 9C21 5 27 8 27 14C23 16 19 15 16 12Z" fill="#EF4444" stroke="#FDE047" strokeWidth="1.6" />
          <path d="M19 10L24 11L22 14" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'thuong_xuyen_giap':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M5 27L21 11" stroke="#B45309" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M18 10L27 5L22 14L19 13Z" fill="#FDE047" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="2.2" fill="#FBBF24" />
        </svg>
      );
    case 'song_dao_toc_chien':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M6 22L18 7L20 11L9 25Z" fill="#FED7AA" stroke="#F97316" strokeWidth="1.6" />
          <path d="M14 25L26 10L27 15L17 27Z" fill="#FDBA74" stroke="#EA580C" strokeWidth="1.6" />
        </svg>
      );
    case 'cung_sam_set':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M10 5C21 8 23 24 10 27" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
          <path d="M10 6L10 26" stroke="#E0F2FE" strokeWidth="1.4" />
          <path d="M14 16L22 12L19 16L26 15L18 21" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'giap_thien_thach':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M8 7L12 5L20 5L24 7L26 15L22 26H10L6 15Z" fill="#475569" stroke="#CBD5E1" strokeWidth="1.8" />
          <path d="M12 10L16 14L20 10M16 14V24" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'khien_ho_menh':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M7 7L16 4L25 7V16C25 22 20 26 16 28C12 26 7 22 7 16Z" fill="#2563EB" stroke="#93C5FD" strokeWidth="2" />
          <path d="M16 9V22M11 15H21" stroke="#EFF6FF" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'ao_choang_bat_diet':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M11 6L16 9L21 6L26 24L16 27L6 24Z" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.8" />
          <circle cx="16" cy="14" r="3.5" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );
    case 'giap_gai':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <rect x="8" y="8" width="16" height="17" rx="4" fill="#334155" stroke="#94A3B8" strokeWidth="1.8" />
          <path d="M8 12L4 10L8 15M8 19L4 21L8 22M24 12L28 10L24 15M24 19L28 21L24 22" fill="#E2E8F0" />
          <circle cx="16" cy="16" r="3" fill="#C084FC" />
        </svg>
      );
    case 'mu_khang_phep':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M7 19C7 11 11 7 16 7C21 7 25 11 25 19Z" fill="#4F46E5" stroke="#A5B4FC" strokeWidth="1.8" />
          <path d="M5 20H27L25 24H7Z" fill="#312E81" stroke="#C7D2FE" strokeWidth="1.5" />
          <path d="M16 10L18 14H14Z" fill="#FDE047" />
        </svg>
      );
    case 'giay_cuong_phong':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M9 8H16V18L25 20C26 22 25 25 22 25H8V18Z" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.8" />
          <path d="M4 13H11M5 17H10" stroke="#6EE7B7" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'giay_than_toc':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M10 8H17V18L26 20C27 23 25 25 21 25H9Z" fill="#22C55E" stroke="#DCFCE7" strokeWidth="1.8" />
          <path d="M5 11L11 8M4 16L10 14" stroke="#FDE047" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'giay_anh_bo':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M10 8H17V18L26 20C27 23 25 25 21 25H9Z" fill="#0891B2" stroke="#67E8F9" strokeWidth="1.8" />
          <path d="M4 21C7 18 8 13 11 11" stroke="#A5F3FC" strokeWidth="2" strokeLinecap="round" />
          <circle cx="15" cy="14" r="2" fill="#FFFFFF" />
        </svg>
      );
    case 'huyet_kiem':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M6 26L11 21M9 17L15 23" stroke="#9F1239" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M12 20L25 5L27 7L14 22Z" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.5" />
          <path d="M22 18C22 21 25 23 25 25C25 27 23 28 21 28C19 28 18 26.5 18 25C18 23 20 21 22 18Z" fill="#E11D48" />
        </svg>
      );
    case 'luoi_hai_linh_hon':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M11 27L21 7" stroke="#581C87" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M21 7C12 6 6 11 7 18C12 13 17 12 22 13Z" fill="#C084FC" stroke="#F3E8FF" strokeWidth="1.6" />
          <circle cx="18" cy="19" r="2.5" fill="#38BDF8" />
        </svg>
      );
    case 'dong_ho_ma_thuat':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <circle cx="16" cy="17" r="10" fill="#0F766E" stroke="#5EEAD4" strokeWidth="2" />
          <path d="M13 5H19M16 17V11M16 17L20 19" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'qua_cau_nang_luong':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <circle cx="16" cy="16" r="10" fill="#0284C7" stroke="#7DD3FC" strokeWidth="2" />
          <ellipse cx="16" cy="16" rx="13" ry="4.5" transform="rotate(-24 16 16)" stroke="#E0F2FE" strokeWidth="1.6" />
          <circle cx="13" cy="13" r="2.5" fill="#FFFFFF" opacity="0.8" />
        </svg>
      );
    case 'ngoc_chi_mang':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M16 4L25 13L16 28L7 13Z" fill="#EAB308" stroke="#FEF08A" strokeWidth="1.8" />
          <path d="M7 13H25M16 4L12 13L16 28L20 13Z" stroke="#FFFBEB" strokeWidth="1.2" opacity="0.8" />
        </svg>
      );
    case 'linh_thach_huy_diet':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M16 4L24 10L22 24L16 28L10 24L8 10Z" fill="#DB2777" stroke="#F9A8D4" strokeWidth="1.8" />
          <path d="M12 13L16 18L20 13" stroke="#FDF2F8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'phuong_hoang_tai_sinh':
      return (
        <svg viewBox="0 0 32 32" className={className} fill="none">
          <path d="M16 4C11 9 8 15 10 22C12 18 14 16 16 15C18 16 20 18 22 22C24 15 21 9 16 4Z" fill="#F97316" stroke="#FEF08A" strokeWidth="1.6" />
          <path d="M5 17C8 14 11 16 13 21M27 17C24 14 21 16 19 21" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
          <circle cx="16" cy="23" r="3" fill="#FEF08A" />
        </svg>
      );
  }
};
