import { MMKV } from 'react-native-mmkv';
import type { MenuResponse } from '../api/menu';

const KEY = 'menu.last.v1';
const storage = new MMKV({ id: 'menu' });

type Entry = { data: MenuResponse; fetchedAt: number };

// Oxirgi muvaffaqiyatli menyu javobi — oflayn ochilganda ko'rsatiladi.
// Yozuv egasi (foydalanuvchi id) bilan saqlanadi: boshqa hisob uni ko'rmaydi.
export function saveMenu(data: MenuResponse, fetchedAt: number, ownerId: number): void {
  storage.set(KEY, JSON.stringify({ owner: ownerId, data, fetchedAt }));
}

// Faqat shu foydalanuvchiga tegishli yozuv qaytadi; boshqa egali (yoki egasiz eski) yozuv o'chiriladi.
export function loadMenu(ownerId: number | null): Entry | null {
  if (ownerId === null) return null;
  const raw = storage.getString(KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (
      v && typeof v === 'object' &&
      typeof v.fetchedAt === 'number' &&
      v.data && typeof v.data === 'object' &&
      typeof v.data.today === 'string' &&
      typeof v.data.hidden === 'boolean'
    ) {
      if (v.owner !== ownerId) {
        storage.delete(KEY);
        return null;
      }
      return { data: v.data as MenuResponse, fetchedAt: v.fetchedAt };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearMenuCache(): void {
  storage.delete(KEY);
}
