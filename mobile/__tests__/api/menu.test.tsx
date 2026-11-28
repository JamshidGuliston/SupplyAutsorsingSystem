import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../../src/api/client';
import { useMenu } from '../../src/api/menu';
import { saveMenu, loadMenu, clearMenuCache } from '../../src/menu/menuCache';
import { sampleMenu } from '../../__fixtures__/menu';

jest.mock('../../src/api/client', () => ({ api: { get: jest.fn(), post: jest.fn() } }));
const get = api.get as jest.Mock;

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
  });

  it('muvaffaqiyatda ma\'lumot va keshga yozadi', async () => {
    get.mockResolvedValue({ data: sampleMenu });
    renderProbe();
    await waitFor(() => expect(last?.isSuccess).toBe(true));
    expect(last?.data).toEqual(sampleMenu);
    expect(loadMenu()?.data).toEqual(sampleMenu);
    expect(get).toHaveBeenCalledWith('/chef/menu');
  });

  it('keshdagi menyu birinchi renderdayoq bor', () => {
    saveMenu(sampleMenu, Date.now());
    get.mockReturnValue(new Promise(() => {}));
    renderProbe();
    expect(last?.data).toEqual(sampleMenu);
  });

  it('xatoda keshdagi ma\'lumot saqlanib qoladi', async () => {
    saveMenu(sampleMenu, 1000);
    get.mockRejectedValue(new Error('Network Error'));
    renderProbe();
    await waitFor(() => expect(last?.isError).toBe(true));
    expect(last?.data).toEqual(sampleMenu);
  });
});
