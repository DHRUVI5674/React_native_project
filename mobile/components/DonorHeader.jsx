import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Menu,
  Bell,
  ArrowLeft,
  Sparkles,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDonorDrawer } from '../context/DonorDrawerContext';
import { notificationService } from '../services/notificationService';

export default function DonorHeader({
  variant = 'page', // 'brand' | 'page'
  title = 'BhojanSeva',
  subtitle,
  showBack = false,
  showNotifications = true,
  showDrawer = true,
  showBadge = true,
  unreadCount,
  rightAction,
  onBack,
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { openDrawer } = useDonorDrawer();

  const [liveUnreadCount, setLiveUnreadCount] = useState(unreadCount || 0);

  useEffect(() => {
    if (unreadCount !== undefined) {
      setLiveUnreadCount(unreadCount);
    } else {
      notificationService
        .getMyNotifications()
        .then((res) => {
          if (res?.unreadCount !== undefined) {
            setLiveUnreadCount(res.unreadCount);
          }
        })
        .catch(() => {});
    }
  }, [unreadCount]);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  const businessName = user?.organizationName || user?.name || 'Green Leaf Restaurant';

  if (variant === 'brand') {
    return (
      <View style={[styles.container, { paddingTop: insets.top + SPACING.sm }]}>
        {/* Brand logo & tagline */}
        <View style={styles.brandRow}>
          {showDrawer && (
            <TouchableOpacity
              style={styles.drawerBtn}
              onPress={openDrawer}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Open navigation drawer"
            >
              <Menu size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          )}

          <View style={styles.brandInfo}>
            <View style={styles.brandTitleRow}>
              <Image
                source={require('../assets/bhojanseva-logo.png')}
                style={styles.brandLogo}
                resizeMode="contain"
              />
              <Text style={styles.brandName}>BhojanSeva</Text>
              {showBadge && (
                <View style={styles.donorBadge}>
                  <Text style={styles.donorBadgeText}>DONOR</Text>
                </View>
              )}
            </View>
            <Text style={styles.brandTagline}>Share Food • Spread Hope</Text>
          </View>
        </View>

        {/* Right notification bell */}
        <View style={styles.rightRow}>
          {rightAction}
          {showNotifications && (
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={() => router.push('/(tabs)/notifications')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="View notifications"
            >
              <Bell size={21} color={COLORS.textPrimary} />
              {liveUnreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {liveUnreadCount > 9 ? '9+' : liveUnreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  // Variant: 'page' (Standard donor page header with title, subtitle, DONOR badge, bell, and drawer access)
  return (
    <View style={[styles.container, { paddingTop: insets.top + SPACING.sm }]}>
      <View style={styles.leftRow}>
        {showBack ? (
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={handleBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        ) : showDrawer ? (
          <TouchableOpacity
            style={styles.drawerBtn}
            onPress={openDrawer}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Open navigation drawer"
          >
            <Menu size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
        ) : null}

        <View style={styles.pageTitleWrapper}>
          <View style={styles.titleBadgeRow}>
            <Text style={styles.pageTitle} numberOfLines={1}>
              {title}
            </Text>
            {showBadge && (
              <View style={styles.donorBadge}>
                <Text style={styles.donorBadgeText}>DONOR</Text>
              </View>
            )}
          </View>
          {subtitle ? (
            <Text style={styles.pageSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.rightRow}>
        {rightAction}

        {showNotifications && (
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push('/(tabs)/notifications')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="View notifications"
          >
            <Bell size={21} color={COLORS.textPrimary} />
            {liveUnreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {liveUnreadCount > 9 ? '9+' : liveUnreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}

        {showBack && showDrawer && (
          <TouchableOpacity
            style={styles.circleBtn}
            onPress={openDrawer}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Open navigation drawer"
          >
            <Menu size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  drawerBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  brandLogo: {
    width: 22,
    height: 22,
    marginRight: 6,
  },
  brandInfo: {
    justifyContent: 'center',
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -0.3,
  },
  donorBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginLeft: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  donorBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: 0.5,
  },
  brandTagline: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textSecondary,
    letterSpacing: 0.2,
  },
  pageTitleWrapper: {
    flex: 1,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  pageTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pageSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#DC2626',
    borderRadius: RADIUS.full,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800',
  },
});
