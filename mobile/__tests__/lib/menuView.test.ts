import { describe, it, expect } from '@jest/globals';
import {
  isMenuHiddenNow, msUntilMenuVisible, formatTotal, formatPerUnit, relDayLabel,
  isWeekendKey, applyStaleGuard, menuLayout, nextMenuBoundaryMs, serverHiddenRetryAt,
} from '../../src/lib/menuView';
import type { MenuResponse, MenuDay } from '../../src/api/menu';

const at = (iso: string) => new Date(iso);
const day = (date: string): MenuDay => ({ date, precision: 2, groups: [], day_total: [] });
const data = (o: Partial<MenuResponse>): MenuResponse => ({
  today: '2026-11-30', kindgarden: { id: 1, name: 'x' }, hidden: false, visible_from: null,
  day_opened: false, actual: null, estimate: day('2026-11-30'), ...o,
});

describe('menuView', () => {
  it('isMenuHiddenNow 06:00-09:30 oynasi, faqat ish kunlari', () => {
    expect(isMenuHiddenNow(at('2026-11-30T00:59:00Z'))).toBe(false);
    expect(isMenuHiddenNow(at('2026-11-30T01:00:00Z'))).toBe(true);
    expect(isMenuHiddenNow(at('2026-11-30T04:29:00Z'))).toBe(true);
    expect(isMenuHiddenNow(at('2026-11-30T04:30:00Z'))).toBe(false);
    expect(isMenuHiddenNow(at('2026-11-28T02:00:00Z'))).toBe(false);
  });

  it('msUntilMenuVisible', () => {
    expect(msUntilMenuVisible(at('2026-11-30T01:00:00Z'))).toBe(12_600_000);
    expect(msUntilMenuVisible(at('2026-11-30T05:00:00Z'))).toBeNull();
  });

  it('formatTotal', () => {
    expect(formatTotal(1.13, 2)).toBe('1,13');
    expect(formatTotal(2, 2)).toBe('2,00');
    expect(formatTotal(0.76, 3)).toBe('0,760');
    expect(formatTotal(45, 2)).toBe('45,00');
    expect(formatTotal(null, 3)).toBe('—');
  });

  it('formatPerUnit', () => {
    expect(formatPerUnit(25)).toBe('25');
    expect(formatPerUnit(0.5)).toBe('0,5');
    expect(formatPerUnit(12.5)).toBe('12,5');
    // Xom qiymat: 3 xonaga yaxlitlanmaydi (spets §7).
    expect(formatPerUnit(0.0625)).toBe('0,0625');
    expect(formatPerUnit(0.00125)).toBe('0,00125');
    // Faqat ikkilik shovqini tashlanadi (xodimlar uchun yig'indi).
    expect(formatPerUnit(0.1 + 0.2)).toBe('0,3');
  });

  it('relDayLabel', () => {
    expect(relDayLabel('2026-11-28', '2026-11-28')).toBe('Bugun');
    expect(relDayLabel('2026-11-29', '2026-11-28')).toBe('Ertaga');
    expect(relDayLabel('2026-11-30', '2026-11-28')).toBe('Dushanba');
    expect(relDayLabel('2026-12-01', '2026-11-30')).toBe('Ertaga');
  });

  it('isWeekendKey', () => {
    expect(isWeekendKey('2026-11-29')).toBe(true);
    expect(isWeekendKey('2026-11-27')).toBe(false);
  });

  it('applyStaleGuard', () => {
    const old = data({ today: '2026-11-27', day_opened: true, actual: day('2026-11-27'), hidden: true });
    const r = applyStaleGuard(old, '2026-11-28');
    expect(r.actual).toBeNull();
    expect(r.day_opened).toBe(false);
    expect(r.today).toBe('2026-11-28');
    expect(r.hidden).toBe(false);
    expect(r.estimate).toBe(old.estimate);
    const same = data({});
    expect(applyStaleGuard(same, '2026-11-30')).toBe(same);
  });

  it("applyStaleGuard: o'tib ketgan kunning taxminiy menyusi ham tashlanadi", () => {
    // Juma keshi: taxminiy dushanba uchun; dushanba ertalab hali kerak, seshanba — yo'q.
    const fri = data({ today: '2026-11-27', estimate: day('2026-11-30') });
    expect(applyStaleGuard(fri, '2026-11-30').estimate).toBe(fri.estimate);
    expect(applyStaleGuard(fri, '2026-11-29').estimate).toBe(fri.estimate);
    expect(applyStaleGuard(fri, '2026-12-01').estimate).toBeNull();
    // Kesh kuni o'zgarmagan bo'lsa tegilmaydi.
    expect(applyStaleGuard(data({ estimate: day('2026-11-30') }), '2026-11-30').estimate).not.toBeNull();
  });

  it('menuLayout', () => {
    expect(menuLayout(data({ today: '2026-11-28' }))).toEqual({ segments: false, defaultTab: 'estimate' });
    expect(menuLayout(data({ actual: day('2026-11-30'), day_opened: true }))).toEqual({ segments: true, defaultTab: 'actual' });
    expect(menuLayout(data({}))).toEqual({ segments: true, defaultTab: 'estimate' });
    // Dam olish kuni, lekin texnolog kunni ochgan: almashtirgich ko'rinadi.
    expect(menuLayout(data({ today: '2026-11-28', day_opened: true }))).toEqual({ segments: true, defaultTab: 'estimate' });
    expect(
      menuLayout(data({ today: '2026-11-29', day_opened: true, actual: day('2026-11-29') })),
    ).toEqual({ segments: true, defaultTab: 'actual' });
  });

  it('nextMenuBoundaryMs: 06:00, 09:30 (ish kuni) yoki Toshkent yarim tuni — qaysi biri oldin', () => {
    // Dushanba 05:55 -> 06:00
    expect(nextMenuBoundaryMs(at('2026-11-30T00:55:00Z'))).toBe(Date.parse('2026-11-30T01:00:00Z'));
    // Dushanba 06:00 aniq -> 09:30
    expect(nextMenuBoundaryMs(at('2026-11-30T01:00:00Z'))).toBe(Date.parse('2026-11-30T04:30:00Z'));
    // Dushanba 10:00 -> seshanba 00:00
    expect(nextMenuBoundaryMs(at('2026-11-30T05:00:00Z'))).toBe(Date.parse('2026-11-30T19:00:00Z'));
    // Shanba 05:55 -> yakshanba 00:00 (dam olish kuni oyna yo'q)
    expect(nextMenuBoundaryMs(at('2026-11-28T00:55:00Z'))).toBe(Date.parse('2026-11-28T19:00:00Z'));
  });

  it("serverHiddenRetryAt: visible_from kelajakda bo'lsa o'sha payt, aks holda 45 s keyin", () => {
    const h = data({ hidden: true, visible_from: '09:30', estimate: null });
    // So'rov 05:59 da (mijoz soati orqada): 09:30 gacha kutamiz.
    expect(serverHiddenRetryAt(h, Date.parse('2026-11-30T00:59:00Z'))).toBe(Date.parse('2026-11-30T04:30:00Z'));
    // So'rov 10:00 da: 45 soniyadan keyin qayta.
    const t = Date.parse('2026-11-30T05:00:00Z');
    expect(serverHiddenRetryAt(h, t)).toBe(t + 45_000);
    expect(serverHiddenRetryAt(data({ hidden: true, visible_from: null }), t)).toBe(t + 45_000);
  });
});
