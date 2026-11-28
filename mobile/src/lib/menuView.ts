// Menyu ekrani uchun sof ko'rsatish qarorlari. Intl va toLocaleString ishlatilmaydi.
import type { MenuResponse } from '../api/menu';
import {
  tashkentDateKey,
  tashkentHHMM,
  weekdayForKey,
  uzDateLabelForKey,
  tashkentWallTimeMs,
  addDaysToKey,
} from './uzTime';

const HIDE_FROM = '06:00';
const HIDE_UNTIL = '09:30';

const hhmmToMin = (s: string): number => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

// Yakshanba (0) va shanba (6) dam olish kunlari.
export function isWeekendKey(key: string): boolean {
  const w = weekdayForKey(key);
  return w === 0 || w === 6;
}

// Dush-Juma, Toshkent 06:00 <= vaqt < 09:30 oralig'ida menyu yashirin (backend MenuWindow bilan bir xil).
export function isMenuHiddenNow(now: Date): boolean {
  if (isWeekendKey(tashkentDateKey(now))) return false;
  const t = tashkentHHMM(now);
  return t >= HIDE_FROM && t < HIDE_UNTIL;
}

// Menyu ko'rinadigan paytgacha millisekundlar; oynadan tashqarida null.
export function msUntilMenuVisible(now: Date): number | null {
  if (!isMenuHiddenNow(now)) return null;
  const diffMin = hhmmToMin(HIDE_UNTIL) - hhmmToMin(tashkentHHMM(now));
  const secMs = now.getUTCSeconds() * 1000 + now.getUTCMilliseconds();
  return diffMin * 60_000 - secMs;
}

// Ekran holati o'zgaradigan keyingi soat chegarasi (UTC ms): ish kuni 06:00 va 09:30,
// har kuni Toshkent yarim tuni — qaysi biri oldin kelsa.
export function nextMenuBoundaryMs(now: Date): number {
  const key = tashkentDateKey(now);
  const t = now.getTime();
  const candidates = [tashkentWallTimeMs(addDaysToKey(key, 1), '00:00')];
  if (!isWeekendKey(key)) {
    candidates.push(tashkentWallTimeMs(key, HIDE_FROM), tashkentWallTimeMs(key, HIDE_UNTIL));
  }
  return Math.min(...candidates.filter((c) => c > t));
}

// Server "yashirin" degan, mijoz soati esa ochiq: qachon qayta so'rash (UTC ms).
// visible_from shu kuni hali kelmagan bo'lsa — o'sha payt, aks holda javobdan 45 s keyin.
export const SERVER_HIDDEN_RETRY_MS = 45_000;
export function serverHiddenRetryAt(d: MenuResponse, fetchedAt: number): number {
  if (d.visible_from) {
    const at = tashkentWallTimeMs(d.today, d.visible_from);
    if (at > fetchedAt) return at;
  }
  return fetchedAt + SERVER_HIDDEN_RETRY_MS;
}

// Vergul kasr belgisi, aniq xonalar soni bilan; null -> "—".
export function formatTotal(v: number | null, precision: 2 | 3): string {
  if (v === null) return '—';
  return v.toFixed(precision).replace('.', ',');
}

// Bir birlikka me'yor: xom qiymat (yaxlitlanmaydi), oxiridagi nollarsiz, vergul bilan.
// toPrecision(12) faqat ikkilik shovqinini tashlaydi (0.1 + 0.2 -> 0.3), 0.0625 o'zgarmaydi.
export function formatPerUnit(v: number): string {
  return String(Number(v.toPrecision(12))).replace('.', ',');
}

export function relDayLabel(key: string, todayKey: string): string {
  if (key === todayKey) return 'Bugun';
  if (key === addDaysToKey(todayKey, 1)) return 'Ertaga';
  return uzDateLabelForKey(key).split(',')[0];
}

// Eski kesh: kun o'zgargan bo'lsa "kun ochilgan" va haqiqiy menyuni tashlab yuboramiz;
// sanasi bugundan oldin qolgan taxminiy menyu ham endi kerak emas (YYYY-MM-DD satr solishtiruvi).
export function applyStaleGuard(d: MenuResponse, todayKey: string): MenuResponse {
  if (d.today === todayKey) return d;
  const estimate = d.estimate && d.estimate.date < todayKey ? null : d.estimate;
  return { ...d, today: todayKey, day_opened: false, actual: null, hidden: false, estimate };
}

export function menuLayout(d: MenuResponse): { segments: boolean; defaultTab: 'actual' | 'estimate' } {
  return {
    segments: !(isWeekendKey(d.today) && !d.day_opened),
    defaultTab: d.actual ? 'actual' : 'estimate',
  };
}
