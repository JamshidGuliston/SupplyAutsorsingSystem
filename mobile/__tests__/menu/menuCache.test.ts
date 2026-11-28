import { saveMenu, loadMenu, clearMenuCache } from '../../src/menu/menuCache';
import { MMKV } from 'react-native-mmkv';
import { sampleMenu } from '../../__fixtures__/menu';

describe('menuCache', () => {
  afterEach(() => clearMenuCache());

  it('saqlangan menyu qaytib o\'qiladi', () => {
    saveMenu(sampleMenu, 1764560700000);
    expect(loadMenu()).toEqual({ data: sampleMenu, fetchedAt: 1764560700000 });
  });

  it('buzilgan JSON bo\'lsa null', () => {
    new MMKV({ id: 'menu' }).set('menu.last.v1', '{not json');
    expect(loadMenu()).toBeNull();
  });

  it('noto\'g\'ri shakl bo\'lsa null', () => {
    new MMKV({ id: 'menu' }).set('menu.last.v1', JSON.stringify({ data: 1, fetchedAt: 'x' }));
    expect(loadMenu()).toBeNull();
  });

  it('clearMenuCache keshni tozalaydi', () => {
    saveMenu(sampleMenu, 1);
    clearMenuCache();
    expect(loadMenu()).toBeNull();
  });
});
