import type { MenuResponse } from '../src/api/menu';

export const sampleMenu: MenuResponse = {
  today: '2026-11-28',
  kindgarden: { id: 7, name: '12-son DMTT' },
  hidden: false,
  visible_from: null,
  day_opened: true,
  actual: {
    date: '2026-11-28',
    precision: 2,
    groups: [
      {
        age_range: { id: 1, name: '1–3 yosh' },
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
                name: 'Sho\'rva',
                products: [{ id: 9, name: 'Guruch', unit: 'kg', per_child: 30, per_child_unit: 'g', total: 0.6 }],
              },
            ],
          },
        ],
        workers: null,
      },
    ],
    day_total: [{ id: 9, name: 'Guruch', unit: 'kg', total: 0.6 }],
  },
  estimate: null,
};
