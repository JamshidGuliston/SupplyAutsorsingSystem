import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { Segmented } from '../../src/components/Segmented';

type Tab = 'actual' | 'estimate';

const options: { value: Tab; label: string }[] = [
  { value: 'actual', label: 'Haqiqiy · Bugun' },
  { value: 'estimate', label: 'Taxminiy · Ertaga' },
];

describe('Segmented', () => {
  it('ikkala variant yozuvini chizadi', () => {
    const { getByText } = render(
      <Segmented options={options} value="actual" onChange={() => {}} testID="seg" />,
    );
    expect(getByText('Haqiqiy · Bugun')).toBeTruthy();
    expect(getByText('Taxminiy · Ertaga')).toBeTruthy();
  });

  it('bosilgan variant qiymati bilan onChange chaqiriladi', () => {
    const onChange = jest.fn();
    const { getByText } = render(
      <Segmented options={options} value="actual" onChange={onChange} />,
    );
    fireEvent.press(getByText('Taxminiy · Ertaga'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('estimate');
  });

  it('tanlangan variant accessibilityState.selected = true, boshqasi false', () => {
    const { getByRole, getByTestId } = render(
      <Segmented options={options} value="estimate" onChange={() => {}} testID="seg" />,
    );
    expect(getByTestId('seg').props.accessibilityRole).toBe('tablist');
    const actual = getByRole('tab', { name: 'Haqiqiy · Bugun' });
    const estimate = getByRole('tab', { name: 'Taxminiy · Ertaga' });
    expect(estimate.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(actual.props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
  });

  it("tanlangan 'warn' variant yozuvi sariq, tanlanmagani kulrang", () => {
    const flat = (node: any) => StyleSheet.flatten(node.props.style);
    const warnOpts: { value: Tab; label: string; tone?: 'warn' }[] = [
      { value: 'actual', label: 'Haqiqiy · Bugun' },
      { value: 'estimate', label: 'Taxminiy · Ertaga', tone: 'warn' },
    ];
    const r = render(<Segmented options={warnOpts} value="estimate" onChange={() => {}} />);
    expect(flat(r.getByText('Taxminiy · Ertaga')).color).toBe('#9A5B00');
    expect(flat(r.getByText('Haqiqiy · Bugun')).color).toBe('#55575C');
    r.rerender(<Segmented options={warnOpts} value="actual" onChange={() => {}} />);
    expect(flat(r.getByText('Haqiqiy · Bugun')).color).toBe('#0D0D0D');
  });
});
