import { MMKV } from 'react-native-mmkv';
import type { MenuResponse } from '../api/menu';

const KEY = 'menu.last.v1';
const storage = new MMKV({ id: 'menu' });

// Oxirgi muvaffaqiyatli menyu javobi — oflayn ochilganda ko'rsatiladi.
export function saveMenu(data: MenuResponse, fetchedAt: number): void {
  storage.set(KEY, JSON.stringify({ data, fetchedAt }));
}

export function loadMenu(): { data: MenuResponse; fetchedAt: number } | null {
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
      return v as { data: MenuResponse; fetchedAt: number };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearMenuCache(): void {
  storage.delete(KEY);
}
