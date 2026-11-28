import React from 'react';
import { render } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { MainTabs } from '../../src/navigation/MainTabs';

// Faqat tab paneli tekshiriladi: ekranlar (va ularning native modullari) sodda o'rinbosar bilan.
jest.mock('../../src/screens/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('../../src/screens/MenuScreen', () => ({ MenuScreen: () => null }));
jest.mock('../../src/screens/AttendanceScreen', () => ({ AttendanceScreen: () => null }));
jest.mock('../../src/screens/NotificationsScreen', () => ({ NotificationsScreen: () => null }));
jest.mock('../../src/screens/ProfileScreen', () => ({ ProfileScreen: () => null }));

describe('MainTabs', () => {
  it('tablar tartibi: Bosh, Menyu, Davomat, Xabarlar, Profil', () => {
    const s = render(
      <NavigationContainer>
        <MainTabs />
      </NavigationContainer>,
    );
    const labels = s
      .getAllByText(/^(Bosh|Menyu|Davomat|Xabarlar|Profil)$/)
      .map((n) => n.props.children);
    expect(labels).toEqual(['Bosh', 'Menyu', 'Davomat', 'Xabarlar', 'Profil']);
    s.unmount();
  });
});
