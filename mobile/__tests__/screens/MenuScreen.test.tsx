import React from 'react';
import { render, fireEvent, act } from '@testing-library/react-native';
import { RefreshControl } from 'react-native';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { MenuScreen } from '../../src/screens/MenuScreen';
import { api } from '../../src/api/client';
import { saveMenu as saveMenuFor, clearMenuCache } from '../../src/menu/menuCache';
import { saveUser, clearUser } from '../../src/auth/userStore';
import type { MenuDay, MenuResponse } from '../../src/api/menu';

// Menyu so'rovi shu axios nusxasi orqali ketadi — tarmoq chegarasida soxtalashtiramiz.
jest.mock('../../src/api/client', () => ({ api: { get: jest.fn(), post: jest.fn() } }));

const get = api.get as jest.Mock;

// Kirgan oshpaz (kesh egasi).
const USER = { id: 1, name: 'A', email: 'a@t.l', role_id: 6 };
const saveMenu = (d: MenuResponse, at: number) => saveMenuFor(d, at, USER.id);

const day = (date: string, precision: 2 | 3, total: number): MenuDay => ({
  date,
  precision,
  groups: [
    {
      age_range: { id: 1, name: '3–7 yosh' },
      menu_name: 'Menyu 1',
      children_count: 20,
      workers_count: 2,
      meals: [
        {
          id: 1,
          name: 'Nonushta',
          foods: [
            {
              id: 5,
              name: "Bo'tqa",
              products: [
                { id: 9, name: 'Guruch', unit: 'кг', per_child: 30, per_child_unit: 'g', total },
              ],
            },
          ],
        },
      ],
      workers: null,
    },
  ],
  day_total: [{ id: 9, name: 'Guruch', unit: 'кг', total }],
});

// Dushanba 30-noyabr: haqiqiy bugungi va ertangi taxminiy menyu.
const full = (over: Partial<MenuResponse> = {}): MenuResponse => ({
  today: '2026-11-30',
  kindgarden: { id: 7, name: '12-son DMTT' },
  hidden: false,
  visible_from: null,
  day_opened: true,
  actual: day('2026-11-30', 3, 0.76),
  estimate: day('2026-12-01', 2, 1.13),
  ...over,
});

const hiddenResp = (): MenuResponse => ({
  ...full(),
  hidden: true,
  visible_from: '09:30',
  day_opened: false,
  actual: null,
  estimate: null,
});

function renderMenu() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MenuScreen />
    </QueryClientProvider>,
  );
}

describe('MenuScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearMenuCache();
    saveUser(USER);
    jest.useFakeTimers();
  });

  afterEach(() => {
    clearUser();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it("dam olish kuni: almashtirgich yo'q, faqat taxminiy menyu", async () => {
    jest.setSystemTime(new Date('2026-11-28T09:39:00Z'));
    get.mockResolvedValue({
      data: full({ today: '2026-11-28', day_opened: false, actual: null }),
    });
    const s = renderMenu();
    expect(await s.findByText('TAXMINIY MENYU')).toBeTruthy();
    expect(s.getAllByText('1,13 кг').length).toBeGreaterThan(0);
    expect(s.queryByText('Haqiqiy · Bugun')).toBeNull();
    expect(s.getByText('12-son DMTT')).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/chef/menu');
  });

  it("ish kuni: avval haqiqiy, almashtirgich bilan taxminiyga o'tadi", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockResolvedValue({ data: full() });
    const s = renderMenu();
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
    expect(s.getAllByText('0,760 кг').length).toBeGreaterThan(0);
    expect(s.queryByText('TAXMINIY MENYU')).toBeNull();
    fireEvent.press(s.getByText('Taxminiy · Ertaga'));
    expect(s.getByText('TAXMINIY MENYU')).toBeTruthy();
    expect(s.queryByText('HAQIQIY MENYU')).toBeNull();
  });

  it("kun ochilmagan: haqiqiy tabida 'hali tayyor emas'", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockResolvedValue({ data: full({ day_opened: false, actual: null }) });
    const s = renderMenu();
    expect(await s.findByText('TAXMINIY MENYU')).toBeTruthy();
    fireEvent.press(s.getByText('Haqiqiy · Bugun'));
    expect(s.getByText('Bugungi menyu hali tayyor emas')).toBeTruthy();
    expect(
      s.getByText(
        "Texnolog kunni ochgandan keyin shu yerda chiqadi. Hozircha taxminiy menyuni ko'rishingiz mumkin.",
      ),
    ).toBeTruthy();
  });

  it("kun ochilgan, lekin menyu yo'q; taxminiy ham yo'q", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockResolvedValue({ data: full({ actual: null, estimate: null }) });
    const s = renderMenu();
    // Haqiqiy yo'q — standart tanlov taxminiy.
    expect(await s.findByText('Keyingi ish kuni menyusi hali tuzilmagan')).toBeTruthy();
    expect(s.getByText('Texnolog menyuni tuzgach shu yerda chiqadi.')).toBeTruthy();
    expect(s.getByText('Taxminiy')).toBeTruthy();
    fireEvent.press(s.getByText('Haqiqiy · Bugun'));
    expect(s.getByText("Bugun bog'changiz uchun menyu yo'q")).toBeTruthy();
    expect(s.getByText('Texnologga murojaat qiling.')).toBeTruthy();
  });

  it("server yashirgan: faqat 'Menyular tayyorlanmoqda'", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockResolvedValue({ data: hiddenResp() });
    const s = renderMenu();
    expect(await s.findByText('Menyular tayyorlanmoqda')).toBeTruthy();
    expect(
      s.getByText(
        'Bolalar soni aniqlangach, 09:30 dan keyin bugungi haqiqiy va keyingi ish kuni taxminiy menyusi shu yerda chiqadi.',
      ),
    ).toBeTruthy();
    expect(s.queryByText('Haqiqiy · Bugun')).toBeNull();
    expect(s.queryByText(/^Taxminiy/)).toBeNull();
  });

  it('ertalabki oyna keshdan ustun', () => {
    saveMenu(full(), Date.parse('2026-11-30T00:30:00Z'));
    jest.setSystemTime(new Date('2026-11-30T01:30:00Z'));
    get.mockReturnValue(new Promise(() => {}));
    const s = renderMenu();
    expect(s.getByText('Menyular tayyorlanmoqda')).toBeTruthy();
    expect(s.queryByText('TAXMINIY MENYU')).toBeNull();
    expect(s.queryByText('HAQIQIY MENYU')).toBeNull();
  });

  it('09:30 da oyna tugaganda menyu o\'zi qayta so\'raladi', async () => {
    jest.setSystemTime(new Date('2026-11-30T04:29:00Z'));
    get.mockResolvedValueOnce({ data: hiddenResp() }).mockResolvedValueOnce({ data: full() });
    const s = renderMenu();
    expect(await s.findByText('Menyular tayyorlanmoqda')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(61_000);
    });
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("oflayn, kesh bor: menyu va 'Internet yo'q · 08:05 dagi menyu'", async () => {
    saveMenu(full(), Date.parse('2026-11-30T03:05:00Z'));
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockRejectedValue(new Error('Network Error'));
    const s = renderMenu();
    expect(await s.findByText("Internet yo'q · 08:05 dagi menyu")).toBeTruthy();
    expect(s.getByText('HAQIQIY MENYU')).toBeTruthy();
  });

  it("eski kesh: kechagi haqiqiy menyu ko'rsatilmaydi", async () => {
    saveMenu(
      full({ today: '2026-11-27', actual: day('2026-11-27', 3, 0.76), estimate: day('2026-11-30', 2, 1.13) }),
      Date.parse('2026-11-27T10:00:00Z'),
    );
    jest.setSystemTime(new Date('2026-11-28T05:00:00Z'));
    get.mockRejectedValue(new Error('Network Error'));
    const s = renderMenu();
    expect(await s.findByText(/^Internet yo'q · /)).toBeTruthy();
    expect(s.queryByText('HAQIQIY MENYU')).toBeNull();
    expect(s.getByText('TAXMINIY MENYU')).toBeTruthy();
  });

  it("xato, kesh yo'q: 'Ma'lumotni yuklab bo'lmadi' va qayta urinish", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockRejectedValue(new Error('Network Error'));
    const s = renderMenu();
    expect(await s.findByText("Ma'lumotni yuklab bo'lmadi")).toBeTruthy();
    expect(s.getByText("Internet bilan bog'lanib bo'lmadi. Qayta urinib ko'ring.")).toBeTruthy();
    get.mockResolvedValue({ data: full() });
    fireEvent.press(s.getByText('Qayta urinish'));
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
  });

  it("yuklanmoqda, kesh yo'q: skelet kartalar", () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockReturnValue(new Promise(() => {}));
    const s = renderMenu();
    expect(s.getByTestId('menu-skeleton')).toBeTruthy();
  });

  it("05:55 da ochilgan: 06:00 da foydalanuvchi harakatisiz yashirin karta", async () => {
    jest.setSystemTime(new Date('2026-11-30T00:55:00Z'));
    get.mockResolvedValueOnce({ data: full() }).mockResolvedValueOnce({ data: hiddenResp() });
    const s = renderMenu();
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(5 * 60_000 + 2_000);
    });
    expect(s.getByText('Menyular tayyorlanmoqda')).toBeTruthy();
    expect(s.queryByText('HAQIQIY MENYU')).toBeNull();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("23:59 da ochilgan: yarim tundan keyin bugungi kalit va yorliqlar yangilanadi", async () => {
    jest.setSystemTime(new Date('2026-11-30T18:59:00Z'));
    // Yarim tundagi qayta so'rov javob bermaydi — eski kesh himoyasi ishlaydi.
    get.mockResolvedValueOnce({ data: full() }).mockReturnValueOnce(new Promise(() => {}));
    const s = renderMenu();
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
    expect(s.getByText('Taxminiy · Ertaga')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(62_000);
    });
    expect(get).toHaveBeenCalledTimes(2);
    expect(s.queryByText('HAQIQIY MENYU')).toBeNull();
    expect(s.getByText('Taxminiy · Bugun')).toBeTruthy();
    expect(s.getByText('TAXMINIY MENYU')).toBeTruthy();
  });

  it("server yashirgan, mijoz soati esa ochiq: qayta so'rab tiklanadi", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockResolvedValueOnce({ data: hiddenResp() }).mockResolvedValueOnce({ data: full() });
    const s = renderMenu();
    expect(await s.findByText('Menyular tayyorlanmoqda')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    expect(get).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(16_000);
    });
    expect(get).toHaveBeenCalledTimes(2);
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
    expect(s.queryByText('Menyular tayyorlanmoqda')).toBeNull();
  });

  it("server yashirgan javob xato bilan eskirsa — faqat soatga ishoniladi", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get.mockResolvedValueOnce({ data: hiddenResp() }).mockRejectedValueOnce(new Error('Network Error'));
    const s = renderMenu();
    expect(await s.findByText('Menyular tayyorlanmoqda')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(46_000);
    });
    expect(await s.findByText(/^Internet yo'q · /)).toBeTruthy();
    expect(s.queryByText('Menyular tayyorlanmoqda')).toBeNull();
  });

  it("tarmoq yo'q, so'rov to'xtatilgan, kesh yo'q: xato emas, skelet", () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    onlineManager.setOnline(false);
    try {
      const s = renderMenu();
      expect(get).not.toHaveBeenCalled();
      expect(s.getByTestId('menu-skeleton')).toBeTruthy();
      expect(s.queryByText("Ma'lumotni yuklab bo'lmadi")).toBeNull();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it("qayta so'rov haqiqiy menyuni keltirsa standart tab haqiqiyga o'tadi", async () => {
    jest.setSystemTime(new Date('2026-11-30T05:00:00Z'));
    get
      .mockResolvedValueOnce({ data: full({ day_opened: false, actual: null }) })
      .mockResolvedValueOnce({ data: full() });
    const s = renderMenu();
    expect(await s.findByText('TAXMINIY MENYU')).toBeTruthy();
    await act(async () => {
      await s.UNSAFE_getByType(RefreshControl).props.onRefresh();
    });
    expect(await s.findByText('HAQIQIY MENYU')).toBeTruthy();
    expect(s.queryByText('TAXMINIY MENYU')).toBeNull();
  });
});
