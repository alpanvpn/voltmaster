export type Specialty = 'electrician' | 'plumber' | 'hvac' | 'renovation' | 'other';

export interface SpecialtyConfig {
  id: Specialty;
  label: string;
  masterRole: string;
  passportHeader: string;
  roomTags: string[];
}

export const SPECIALTIES: Record<Specialty, SpecialtyConfig> = {
  electrician: {
    id: 'electrician',
    label: 'Электрика',
    masterRole: 'Частный электрик',
    passportHeader: 'ПАСПОРТ ЭЛЕКТРИКИ',
    roomTags: ['Щиток', 'Кухня', 'Спальня', 'Зал', 'Санузел', 'Коридор', 'Балкон'],
  },
  plumber: {
    id: 'plumber',
    label: 'Сантехника',
    masterRole: 'Мастер сантехники',
    passportHeader: 'ПАСПОРТ САНТЕХНИКИ',
    roomTags: ['Коллекторный узел', 'Санузел', 'Ванная', 'Кухня', 'Тёплый пол', 'Стояки'],
  },
  hvac: {
    id: 'hvac',
    label: 'Отопление и климат',
    masterRole: 'Инженер ОВиК',
    passportHeader: 'ПАСПОРТ ОТОПЛЕНИЯ',
    roomTags: ['Котельная', 'Радиаторы', 'Тёплый пол', 'Вентиляция', 'Кондиционеры', 'Трассы'],
  },
  renovation: {
    id: 'renovation',
    label: 'Отделка и ремонт',
    masterRole: 'Бригада / отделочник',
    passportHeader: 'ПАСПОРТ РЕМОНТА',
    roomTags: ['Кухня', 'Гостиная', 'Спальня', 'Санузел', 'Прихожая', 'Потолки', 'Стяжка'],
  },
  other: {
    id: 'other',
    label: 'Универсальный',
    masterRole: 'Инженер-монтажник',
    passportHeader: 'ИНЖЕНЕРНЫЙ ПАСПОРТ',
    roomTags: ['Щиток', 'Коллекторный узел', 'Кухня', 'Санузел', 'Комната', 'Коридор'],
  },
};

export const SPECIALTY_LIST: SpecialtyConfig[] = Object.values(SPECIALTIES);

export const MATERIAL_UNITS = ['шт', 'м', 'бухта', 'компл.', 'упак.', 'м²', 'л', 'кг'] as const;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB after client compression
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB per video clip

export const ADMIN_SUPPORT_HINT = 'Напишите администратору в Telegram @voltmaster_admin для продления доступа.';
