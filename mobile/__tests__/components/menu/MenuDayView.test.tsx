import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { MenuDayView } from '../../../src/components/menu/MenuDayView';
import type { MenuDay, MenuGroup } from '../../../src/api/menu';

// Task 4 dagi dam olish kuni javobining `estimate` qismi (45 bola, 6 xodim, 2 xona).
const group3to7 = (): MenuGroup => ({
  age_range: { id: 4, name: '3-7 ёш' },
  menu_name: '5-кун',
  children_count: 45,
  workers_count: 6,
  meals: [
    {
      id: 1,
      name: 'Нонушта',
      foods: [
        {
          id: 31,
          name: 'Сутли гуруч бўтқа',
          products: [
            { id: 7, name: 'Гуруч', unit: 'кг', per_child: 25, per_child_unit: 'g', total: 1.13 },
            { id: 9, name: 'Сут', unit: 'л', per_child: 150, per_child_unit: 'g', total: 6.75 },
          ],
        },
      ],
    },
    {
      id: 3,
      name: 'Тушлик',
      foods: [
        {
          id: 50,
          name: 'Палов',
          products: [
            { id: 7, name: 'Гуруч', unit: 'кг', per_child: 45, per_child_unit: 'g', total: 2.03 },
          ],
        },
        {
          id: 52,
          name: 'Мастава',
          products: [
            { id: 7, name: 'Гуруч', unit: 'кг', per_child: 20, per_child_unit: 'g', total: 0.9 },
            { id: 11, name: 'Мол гўшти', unit: 'кг', per_child: 30, per_child_unit: 'g', total: 1.35 },
          ],
        },
      ],
    },
    {
      id: 4,
      name: 'Полдник',
      foods: [
        {
          id: 60,
          name: 'Тухум',
          products: [
            { id: 15, name: 'Тухум', unit: 'дона', per_child: 1, per_child_unit: 'дона', total: 45 },
          ],
        },
      ],
    },
  ],
  workers: {
    foods: [{ id: 52, name: 'Мастава' }],
    products: [
      { id: 7, name: 'Гуруч', unit: 'кг', per_person: 20, per_child_unit: 'g', total: 0.12 },
      { id: 11, name: 'Мол гўшти', unit: 'кг', per_person: 30, per_child_unit: 'g', total: 0.18 },
    ],
  },
});

const weekendEstimate = (): MenuDay => ({
  date: '2026-11-30',
  precision: 2,
  groups: [group3to7()],
  day_total: [
    { id: 7, name: 'Гуруч', unit: 'кг', total: 4.17 },
    { id: 11, name: 'Мол гўшти', unit: 'кг', total: 1.53 },
    { id: 9, name: 'Сут', unit: 'л', total: 6.75 },
    { id: 15, name: 'Тухум', unit: 'дона', total: 45 },
  ],
});

// Haqiqiy menyu: 3 xona, Гуруч (31) jami 1.125.
const actualDay = (): MenuDay => {
  const d = weekendEstimate();
  d.precision = 3;
  d.groups[0].meals[0].foods[0].products[0].total = 1.125;
  return d;
};

// Ikkinchi guruh: 20 bola, xodimlar bloki yo'q.
const group1to3 = (): MenuGroup => ({
  age_range: { id: 5, name: '1-3 ёш' },
  menu_name: '5-кун',
  children_count: 20,
  workers_count: 0,
  meals: [
    {
      id: 1,
      name: 'Нонушта',
      foods: [
        {
          id: 31,
          name: 'Сутли гуруч бўтқа',
          products: [
            { id: 7, name: 'Гуруч', unit: 'кг', per_child: 18, per_child_unit: 'g', total: 0.36 },
          ],
        },
      ],
    },
  ],
  workers: null,
});

const twoGroups = (): MenuDay => {
  const d = weekendEstimate();
  d.groups = [group3to7(), group1to3()];
  return d;
};

describe('MenuDayView', () => {
  it('taxminiy: belgi kartasi, ma\'lumot qatori, taom va mahsulot qatorlari', () => {
    const { getByText, getAllByText } = render(
      <MenuDayView day={weekendEstimate()} kind="estimate" />,
    );
    expect(getByText('TAXMINIY MENYU')).toBeTruthy();
    expect(
      getByText('Dushanba, 30-noyabr uchun. Haqiqiy menyu shu kuni tasdiqlanadi.'),
    ).toBeTruthy();
    expect(getByText('45 bola')).toBeTruthy();
    expect(getByText('6 xodim')).toBeTruthy();
    expect(getByText('Нонушта')).toBeTruthy();
    expect(getByText('Сутли гуруч бўтқа')).toBeTruthy();
    expect(getByText('25 g')).toBeTruthy();
    expect(getByText('1,13 кг')).toBeTruthy();
    expect(getByText('1 дона')).toBeTruthy();
    // Тухум taomda ham, kun bo'yi jamida ham bor.
    expect(getAllByText('45,00 дона').length).toBeGreaterThanOrEqual(1);
    // Ustun sarlavhalari har bir taom kartasida.
    expect(getAllByText('1 bola')).toHaveLength(4);
  });

  it('haqiqiy: "HAQIQIY MENYU", sana va 3 xonali jami', () => {
    const { getByText, queryByText } = render(<MenuDayView day={actualDay()} kind="actual" />);
    expect(getByText('HAQIQIY MENYU')).toBeTruthy();
    expect(getByText('Dushanba, 30-noyabr')).toBeTruthy();
    expect(getByText('1,125 кг')).toBeTruthy();
    expect(queryByText('TAXMINIY MENYU')).toBeNull();
  });

  it('xodimlar ovqati bloki: sarlavha, ustunlar va jami', () => {
    const { getByText, getAllByText } = render(
      <MenuDayView day={weekendEstimate()} kind="estimate" />,
    );
    const title = getByText('Xodimlar ovqati · 6 kishi');
    // Katta harf ko'rinishi tipografiyadan, matnning o'zi o'zgarmaydi.
    expect(StyleSheet.flatten(title.props.style).textTransform).toBe('uppercase');
    expect(StyleSheet.flatten(getByText('Нонушта').props.style).textTransform).toBe('uppercase');
    expect(getByText('1 xodim')).toBeTruthy();
    expect(getByText('0,12 кг')).toBeTruthy();
    expect(getByText('0,18 кг')).toBeTruthy();
    // Мастава: tushlik taomi va xodimlar taomi.
    expect(getAllByText('Мастава')).toHaveLength(2);
  });

  it('kun bo\'yi jami: sarlavha, izoh va mahsulotlar', () => {
    const { getByText } = render(<MenuDayView day={weekendEstimate()} kind="estimate" />);
    expect(getByText("Kun bo'yi jami · ombordan olish")).toBeTruthy();
    expect(getByText('Barcha guruhlar, bolalar va xodimlar')).toBeTruthy();
    expect(getByText('Bolalar + xodimlar')).toBeTruthy();
    expect(getByText('4,17 кг')).toBeTruthy();
    expect(getByText('1,53 кг')).toBeTruthy();
  });

  it('bitta guruh: guruh tugmalari yo\'q, guruh nomi faqat ma\'lumot qatorida', () => {
    const { queryAllByRole, getAllByText } = render(
      <MenuDayView day={weekendEstimate()} kind="estimate" />,
    );
    expect(queryAllByRole('button')).toHaveLength(0);
    expect(getAllByText('3-7 ёш')).toHaveLength(1);
  });

  it('ikki guruh: tugmalar, tanlash boshqa guruhni ko\'rsatadi; workers null — xodimlar bloki yo\'q', () => {
    const { getByRole, getByText, queryByText } = render(
      <MenuDayView day={twoGroups()} kind="estimate" />,
    );
    const a = getByRole('button', { name: '3-7 ёш' });
    const b = getByRole('button', { name: '1-3 ёш' });
    expect(a.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(b.props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
    expect(getByText('45 bola')).toBeTruthy();
    expect(getByText('Xodimlar ovqati · 6 kishi')).toBeTruthy();

    fireEvent.press(b);

    expect(getByText('20 bola')).toBeTruthy();
    expect(queryByText('45 bola')).toBeNull();
    expect(getByText('0,36 кг')).toBeTruthy();
    expect(queryByText('Xodimlar ovqati', { exact: false })).toBeNull();
    expect(getByRole('button', { name: '1-3 ёш' }).props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    // Kun bo'yi jami guruh tanloviga bog'liq emas.
    expect(getByText('4,17 кг')).toBeTruthy();
  });

  it('jami null bo\'lsa "—" birliksiz', () => {
    const d = weekendEstimate();
    d.groups[0].meals[0].foods[0].products[0].total = null;
    const { getByText, queryByText } = render(<MenuDayView day={d} kind="estimate" />);
    expect(getByText('—')).toBeTruthy();
    expect(queryByText('— кг')).toBeNull();
    expect(queryByText('1,13 кг')).toBeNull();
  });

  it("birlik bo'sh bo'lsa oxirida bo'sh joy qolmaydi", () => {
    const d = weekendEstimate();
    const p = d.groups[0].meals[0].foods[0].products[0];
    p.unit = '';
    p.per_child_unit = '';
    d.day_total[0].unit = '';
    const raw = { normalizer: (t: string) => t };
    const { getByText, queryByText } = render(<MenuDayView day={d} kind="estimate" />);
    expect(getByText('1,13', raw)).toBeTruthy();
    expect(queryByText('1,13 ', raw)).toBeNull();
    expect(getByText('25', raw)).toBeTruthy();
    expect(getByText('4,17', raw)).toBeTruthy();
    expect(queryByText('4,17 ', raw)).toBeNull();
  });
});
