import React from 'react';
import { Tabs } from 'expo-router';
import { Home, Utensils, ClipboardList, Bell, User, BarChart2 } from 'lucide-react-native';
import { COLORS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { DonorDrawerProvider } from '../../context/DonorDrawerContext';
import { NgoDrawerProvider } from '../../context/NgoDrawerContext';
import { VolunteerDrawerProvider } from '../../context/VolunteerDrawerContext';
import DonorDrawer from '../../components/DonorDrawer';
import NgoDrawer from '../../components/NgoDrawer';
import VolunteerDrawer from '../../components/VolunteerDrawer';
import DonorTabBar from '../../components/DonorTabBar';

export default function TabLayout() {
  const { user } = useAuth();

  const getDonationsTitle = () => {
    if (user?.role === 'donor') return 'Donations';
    if (user?.role === 'volunteer') return 'Explore';
    return 'Browse';
  };

  const getActivityTitle = () => {
    if (user?.role === 'donor') return 'Requests';
    if (user?.role === 'volunteer') return 'My Tasks';
    if (user?.role === 'admin') return 'Overview';
    return 'My Requests';
  };

  return (
    <DonorDrawerProvider>
      <NgoDrawerProvider>
        <VolunteerDrawerProvider>
          <Tabs
            tabBar={(props) => <DonorTabBar {...props} />}
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: COLORS.primaryDark,
              tabBarInactiveTintColor: COLORS.textMuted,
            }}
          >
            <Tabs.Screen
              name="index"
              options={{
                title: 'Home',
              }}
            />
            <Tabs.Screen
              name="donations"
              options={{
                title: getDonationsTitle(),
              }}
            />
            <Tabs.Screen
              name="impact"
              options={{
                title: 'Impact',
              }}
            />
            <Tabs.Screen
              name="profile"
              options={{
                title: 'Profile',
              }}
            />
            {/* Secondary tab screens (accessible via Drawer and header notifications) */}
            <Tabs.Screen
              name="activity"
              options={{
                title: getActivityTitle(),
              }}
            />
            <Tabs.Screen
              name="notifications"
              options={{
                title: 'Notifications',
              }}
            />
            <Tabs.Screen name="donor-impact" options={{ href: null }} />
            <Tabs.Screen name="ngo-impact" options={{ href: null }} />
            <Tabs.Screen name="home" options={{ href: null }} />
            <Tabs.Screen name="discover" options={{ href: null }} />
            <Tabs.Screen name="collections" options={{ href: null }} />
            <Tabs.Screen name="donor-dashboard" options={{ href: null }} />
            <Tabs.Screen name="ngo-dashboard" options={{ href: null }} />
          </Tabs>

          {/* Slide-out drawers available on all tab pages */}
          <DonorDrawer />
          <NgoDrawer />
          <VolunteerDrawer />
        </VolunteerDrawerProvider>
      </NgoDrawerProvider>
    </DonorDrawerProvider>
  );
}
