import { saveMenu, loadMenu, clearMenuCache } from '../../src/menu/menuCache';
import { MMKV } from 'react-native-mmkv';
import { sampleMenu } from '../../__fixtures__/menu';

describe('menuCache', () => {
  afterEach(() => clearMenuCache());

  it("saqlangan menyu qaytib o'qiladi", () => {
    saveMenu(sampleMenu, 1764560700000, 1);
    expect(loadMenu(1)).toEqual({ data: sampleMenu, fetchedAt: 1764560700000 });
  });

  it("buzilgan JSON bo'lsa null", () => {
    new MMKV({ id: 'menu' }).set('menu.last.v1', '{not json');
    expect(loadMenu(1)).toBeNull();
  });

  it("noto'g'ri shakl bo'lsa null", () => {
    new MMKV({ id: 'menu' }).set('menu.last.v1', JSON.stringify({ data: 1, fetchedAt: 'x' }));
    expect(loadMenu(1)).toBeNull();
  });

  it('clearMenuCache keshni tozalaydi', () => {
    saveMenu(sampleMenu, 1, 1);
    clearMenuCache();
    expect(loadMenu(1)).toBeNull();
  });

  it("boshqa foydalanuvchining yozuvi e'tiborsiz qoldiriladi va o'chiriladi", () => {
    saveMenu(sampleMenu, 1, 1);
    expect(loadMenu(2)).toBeNull();
    // Yozuv o'chirilgan: egasi uchun ham endi yo'q.
    expect(loadMenu(1)).toBeNull();
  });

  it("foydalanuvchi noma'lum bo'lsa kesh o'qilmaydi", () => {
    saveMenu(sampleMenu, 1, 1);
    expect(loadMenu(null)).toBeNull();
  });

  it("egasi yozilmagan eski yozuv o'qilmaydi", () => {
    new MMKV({ id: 'menu' }).set('menu.last.v1', JSON.stringify({ data: sampleMenu, fetchedAt: 1 }));
    expect(loadMenu(1)).toBeNull();
  });
});
