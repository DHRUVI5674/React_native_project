import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, usePathname } from 'expo-router';
import {
  Home,
  Gift,
  Plus,
  BarChart2,
  User,
  ClipboardList,
  Bell,
  Utensils,
  Compass,
  Truck,
  QrCode,
  Navigation,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS, RADIUS, SHADOWS, SPACING } from '../constants/theme';

export default function DonorTabBar(props = {}) {
  const { state, descriptors, navigation } = props;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  const isDonor = user?.role === 'donor';
  const isVolunteer = user?.role === 'volunteer';

  // If user is a volunteer, use the required 5 tabs: Home, Explore, My Tasks, Impact, Profile
  if (isVolunteer) {
    const activeRouteName = state?.routes && state?.index !== undefined ? state.routes[state.index]?.name : undefined;

    const volunteerTabs = [
      { name: 'index', label: 'Home', icon: Home, route: '/(tabs)' },
      { name: 'activity', label: 'Tasks', icon: ClipboardList, route: '/(tabs)/activity' },
      { name: 'scan', label: 'Scan QR', icon: QrCode, isCenter: true, route: '/qr-scanner' },
      { name: 'routes', label: 'Routes', icon: Navigation, route: '/route-tracking' },
      { name: 'profile', label: 'Profile', icon: User, route: '/(tabs)/profile' },
    ];

    const handleVolunteerTabPress = (tab) => {
      if (tab.isCenter || tab.route === '/qr-scanner') {
        router.push('/qr-scanner');
        return;
      }
      if (tab.route === '/route-tracking') {
        router.push('/route-tracking');
        return;
      }
      if (navigation && typeof navigation.navigate === 'function' && tab.name) {
        navigation.navigate(tab.name);
      } else if (router) {
        if (typeof router.navigate === 'function') {
          router.navigate(tab.route);
        } else {
          router.push(tab.route);
        }
      }
    };

    return (
      <View
        style={[
          styles.container,
          {
            paddingBottom: Math.max(insets.bottom, 8),
            height: 60 + Math.max(insets.bottom, 8),
          },
        ]}
      >
        {volunteerTabs.map((tab) => {
          if (tab.isCenter) {
            return (
              <TouchableOpacity
                key="center-scan-qr"
                style={styles.centerButtonWrapper}
                onPress={() => handleVolunteerTabPress(tab)}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <View style={styles.centerButton}>
                  <QrCode size={26} color="#FFFFFF" strokeWidth={2.4} />
                </View>
                <Text style={styles.centerButtonLabel}>Scan QR</Text>
              </TouchableOpacity>
            );
          }

          const isActive =
            (tab.name === 'index' && (activeRouteName === 'home' || pathname === '/' || pathname === '/(tabs)' || pathname.endsWith('index'))) ||
            (tab.name === 'activity' && (pathname?.includes('activity') || pathname?.includes('donations') || activeRouteName === 'activity' || activeRouteName === 'donations')) ||
            (tab.name === 'routes' && pathname?.includes('route-tracking')) ||
            (tab.name === 'profile' && (pathname?.includes('profile') || activeRouteName === 'profile'));

          const IconComponent = tab.icon;
          const activeColor = COLORS.primaryDark; // #14532D
          const inactiveColor = COLORS.textSecondary;

          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.tabItem}
              onPress={() => handleVolunteerTabPress(tab)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <IconComponent
                size={22}
                color={isActive ? activeColor : inactiveColor}
                strokeWidth={isActive ? 2.4 : 1.9}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isActive ? activeColor : inactiveColor,
                    fontWeight: isActive ? '700' : '500',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  }

  // If user is a donor, use the premium 5-item design: Home, Donations, (+) Add, Impact, Profile
  if (isDonor) {
    const activeRouteName = state?.routes && state?.index !== undefined ? state.routes[state.index]?.name : undefined;

    const donorTabs = [
      { name: 'index', label: 'Home', icon: Home, route: '/(tabs)' },
      { name: 'donations', label: 'My Food', icon: Utensils, route: '/(tabs)/donations' },
      { name: 'add', label: 'Add', isCenter: true },
      { name: 'impact', label: 'Impact', icon: BarChart2, route: '/(tabs)/impact' },
      { name: 'profile', label: 'Profile', icon: User, route: '/(tabs)/profile' },
    ];

    const handleTabPress = (tab) => {
      if (tab.isCenter) {
        router.push('/donation/create');
        return;
      }

      // Safely navigate using navigation if present, or fallback to router
      if (navigation && typeof navigation.navigate === 'function') {
        navigation.navigate(tab.name);
      } else if (router) {
        if (typeof router.navigate === 'function') {
          router.navigate(tab.route);
        } else {
          router.push(tab.route);
        }
      }
    };

    return (
      <View
        style={[
          styles.container,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            height: 62 + Math.max(insets.bottom, 10),
          },
        ]}
      >
        {donorTabs.map((tab) => {
          if (tab.isCenter) {
            return (
              <View key="center-add" style={styles.centerButtonWrapper}>
                <TouchableOpacity
                  style={styles.centerButton}
                  onPress={() => handleTabPress(tab)}
                  activeOpacity={0.88}
                  accessibilityLabel="Add Food Donation"
                >
                  <Plus size={24} color="#FFFFFF" strokeWidth={2.8} />
                </TouchableOpacity>
              </View>
            );
          }

          const isActive =
            activeRouteName === tab.name ||
            (tab.name === 'index' && (activeRouteName === 'home' || pathname === '/' || pathname === '/(tabs)' || pathname.endsWith('index'))) ||
            (pathname && tab.name !== 'index' && pathname.includes(tab.name));

          const IconComponent = tab.icon;
          const activeColor = COLORS.primaryDark; // #14532D as required
          const inactiveColor = COLORS.textMuted;

          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.tabItem}
              onPress={() => handleTabPress(tab)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              <IconComponent
                size={22}
                color={isActive ? activeColor : inactiveColor}
                strokeWidth={isActive ? 2.4 : 1.9}
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color: isActive ? activeColor : inactiveColor,
                    fontWeight: isActive ? '700' : '500',
                  },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  }

  // Non-donor fallback: render tabs dynamically from state
  const routes = state?.routes || [];

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          height: 60 + Math.max(insets.bottom, 8),
        },
      ]}
    >
      {routes.map((route, index) => {
        const options = descriptors?.[route.key]?.options || {};
        if (options.href === null) return null;

        const isFocused = state ? state.index === index : false;

        const onPress = () => {
          if (navigation && typeof navigation.emit === 'function') {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              if (navigation && typeof navigation.navigate === 'function') {
                navigation.navigate(route.name);
                return;
              }
            }
          }

          // Fallback to router
          const target = route.name === 'index' ? '/(tabs)' : `/(tabs)/${route.name}`;
          if (router.navigate) {
            router.navigate(target);
          } else {
            router.push(target);
          }
        };

        const color = isFocused ? COLORS.primary : COLORS.textSecondary;

        let IconComponent = Home;
        if (route.name === 'donations') IconComponent = Utensils;
        if (route.name === 'activity') IconComponent = ClipboardList;
        if (route.name === 'notifications') IconComponent = Bell;
        if (route.name === 'profile') IconComponent = User;
        if (route.name === 'impact') IconComponent = BarChart2;

        return (
          <TouchableOpacity
            key={route.key}
            onPress={onPress}
            style={styles.tabItem}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
          >
            <IconComponent
              size={20}
              color={color}
              strokeWidth={isFocused ? 2.4 : 1.9}
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[
                styles.ngoTabLabel,
                { color, fontWeight: isFocused ? '700' : '500' },
              ]}
            >
              {options.title || route.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: 8,
    ...SHADOWS.md,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 3,
    letterSpacing: -0.1,
  },
  ngoTabLabel: {
    fontSize: 10,
    marginTop: 3,
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  centerButtonWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    top: -12,
  },
  centerButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
});
