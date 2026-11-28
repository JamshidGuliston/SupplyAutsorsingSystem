import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { api } from './client';
import { saveMenu, loadMenu } from '../menu/menuCache';

export interface MenuProduct {
  id: number;
  name: string;
  unit: string;
  per_child: number;
  per_child_unit: string;
  total: number | null;
}

export interface MenuWorkerProduct {
  id: number;
  name: string;
  unit: string;
  per_person: number;
  per_child_unit: string;
  total: number | null;
}

export interface MenuFood {
  id: number;
  name: string;
  products: MenuProduct[];
}

export interface MenuMeal {
  id: number;
  name: string;
  foods: MenuFood[];
}

export interface MenuGroup {
  age_range: { id: number; name: string };
  menu_name: string;
  children_count: number;
  workers_count: number;
  meals: MenuMeal[];
  workers: { foods: { id: number; name: string }[]; products: MenuWorkerProduct[] } | null;
}

export interface MenuDayTotal {
  id: number;
  name: string;
  unit: string;
  total: number | null;
}

export interface MenuDay {
  date: string;
  precision: 2 | 3;
  groups: MenuGroup[];
  day_total: MenuDayTotal[];
}

export interface MenuResponse {
  today: string;
  kindgarden: { id: number; name: string };
  hidden: boolean;
  visible_from: string | null;
  day_opened: boolean;
  actual: MenuDay | null;
  estimate: MenuDay | null;
}

export async function getMenu(): Promise<MenuResponse> {
  const r = await api.get<MenuResponse>('/chef/menu');
  return r.data;
}

export const MENU_KEY = ['menu'] as const;

// Oxirgi muvaffaqiyatli javob MMKV'da: ilova oflayn ochilsa ham menyu darhol ko'rinadi.
export function useMenu(): UseQueryResult<MenuResponse> {
  const cached = loadMenu();
  return useQuery<MenuResponse>({
    queryKey: MENU_KEY,
    queryFn: async () => {
      const data = await getMenu();
      saveMenu(data, Date.now());
      return data;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.fetchedAt,
    staleTime: 30_000,
  });
}
