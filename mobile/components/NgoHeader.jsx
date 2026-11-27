import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Menu, Bell, ArrowLeft } from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useNgoDrawer } from '../context/NgoDrawerContext';
import { notificationService } from '../services/notificationService';

export default function NgoHeader({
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
  const { openDrawer } = useNgoDrawer();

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

  const orgName = user?.organizationName || 'Sneha Foundation';
  const rawName = user?.name || orgName || 'Sneha';
  const firstName = rawName.split(' ')[0];

  if (variant === 'brand') {
    return (
      <View style={[styles.container, { paddingTop: insets.top + SPACING.sm }]}>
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
              <Text style={styles.greetingText} numberOfLines={1}>
                Hello, {firstName} 👋
              </Text>
              {showBadge && (
                <View style={styles.ngoBadge}>
                  <Text style={styles.ngoBadgeText}>RECIPIENT NGO</Text>
                </View>
              )}
            </View>
            <Text style={styles.orgSubtitle} numberOfLines={1}>
              {orgName}
            </Text>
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
        </View>
      </View>
    );
  }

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
              <View style={styles.ngoBadge}>
                <Text style={styles.ngoBadgeText}>RECIPIENT NGO</Text>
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 4,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: SPACING.xs,
  },
  drawerBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  brandInfo: {
    flex: 1,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  greetingText: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  orgSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  ngoBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginLeft: 7,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  ngoBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#2563EB',
    letterSpacing: 0.4,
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
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
    maxWidth: '62%',
  },
  pageSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
    fontWeight: '500',
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    top: 3,
    right: 3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
});
