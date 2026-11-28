import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../../src/api/client';
import { useMenu } from '../../src/api/menu';
import { saveMenu, loadMenu, clearMenuCache } from '../../src/menu/menuCache';
import { saveUser, clearUser } from '../../src/auth/userStore';
import { useAuthStore } from '../../src/auth/authStore';
import { queryClient } from '../../src/api/queryClient';
import { sampleMenu } from '../../__fixtures__/menu';

jest.mock('../../src/api/client', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
// Haqiqiy clearSession uchun: native modullar va davomat/FCM yordamchilari soxta.
jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn(() => Promise.resolve(true)),
  getGenericPassword: jest.fn(() => Promise.resolve(false)),
  resetGenericPassword: jest.fn(() => Promise.resolve(true)),
}));
jest.mock('../../src/attendance/attendanceFlusher', () => ({
  startFlusher: jest.fn(),
  stopFlusher: jest.fn(),
  flushOnce: jest.fn(),
}));
jest.mock('../../src/push/fcm', () => ({
  requestPushPermission: jest.fn().mockResolvedValue(false),
  registerDeviceWithBackend: jest.fn().mockResolvedValue(undefined),
}));
const get = api.get as jest.Mock;

const USER = { id: 1, name: 'A', email: 'a@t.l', role_id: 6 };

let last: ReturnType<typeof useMenu> | null = null;
function Probe() {
  last = useMenu();
  return <Text testID="p">{last.data ? 'data' : 'none'}</Text>;
}

function renderProbe() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
}

describe('useMenu', () => {
  beforeEach(() => {
    last = null;
    get.mockReset();
    clearMenuCache();
    saveUser(USER);
  });

  afterEach(() => {
    clearUser();
    queryClient.clear();
  });

  it('muvaffaqiyatda ma\'lumot va keshga yozadi', async () => {
    get.mockResolvedValue({ data: sampleMenu });
    renderProbe();
    await waitFor(() => expect(last?.isSuccess).toBe(true));
    expect(last?.data).toEqual(sampleMenu);
    expect(loadMenu(1)?.data).toEqual(sampleMenu);
    expect(get).toHaveBeenCalledWith('/chef/menu');
  });

  it('keshdagi menyu birinchi renderdayoq bor', () => {
    saveMenu(sampleMenu, Date.now(), 1);
    get.mockReturnValue(new Promise(() => {}));
    renderProbe();
    expect(last?.data).toEqual(sampleMenu);
  });

  it('xatoda keshdagi ma\'lumot saqlanib qoladi', async () => {
    saveMenu(sampleMenu, 1000, 1);
    get.mockRejectedValue(new Error('Network Error'));
    renderProbe();
    await waitFor(() => expect(last?.isError).toBe(true));
    expect(last?.data).toEqual(sampleMenu);
  });

  it("boshqa foydalanuvchining keshi ko'rsatilmaydi", () => {
    saveMenu(sampleMenu, Date.now(), 2);
    get.mockReturnValue(new Promise(() => {}));
    renderProbe();
    expect(last?.data).toBeUndefined();
  });

  it("chiqishdan keyin tugagan so'rov keshga yozmaydi", async () => {
    await useAuthStore.getState().setSession(USER, 'tok');
    let resolve!: (v: unknown) => void;
    get.mockReturnValue(new Promise((r) => { resolve = r; }));
    renderProbe();
    await useAuthStore.getState().clearSession();
    resolve({ data: sampleMenu });
    await waitFor(() => expect(last?.isSuccess).toBe(true));
    expect(loadMenu(1)).toBeNull();
  });

  it("yashirin javob keshga yozilmaydi — oxirgi haqiqiy menyu qoladi", async () => {
    saveMenu(sampleMenu, 1000, 1);
    const hidden = { ...sampleMenu, hidden: true, visible_from: '09:30', actual: null, estimate: null };
    get.mockResolvedValue({ data: hidden });
    renderProbe();
    await waitFor(() => expect(last?.data?.hidden).toBe(true));
    expect(loadMenu(1)).toEqual({ data: sampleMenu, fetchedAt: 1000 });
  });
});
