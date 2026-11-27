import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Bell,
  CheckCheck,
  HeartHandshake,
  Truck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Utensils,
  ShieldCheck,
  Info,
  Calendar,
  ChevronRight,
  Package,
} from 'lucide-react-native';
import { notificationService } from '../../services/notificationService';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';
import DonorHeader from '../../components/DonorHeader';
import NgoHeader from '../../components/NgoHeader';
import VolunteerHeader from '../../components/VolunteerHeader';

const DONOR_CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'REQUESTS', label: 'Requests' },
  { id: 'DONATIONS', label: 'Donations' },
  { id: 'PICKUPS', label: 'Pickups' },
  { id: 'SYSTEM', label: 'System' },
];

const NGO_CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'REQUESTS', label: 'Requests' },
  { id: 'COLLECTIONS', label: 'Collections' },
  { id: 'DISTRIBUTION', label: 'Distribution' },
  { id: 'SYSTEM', label: 'System' },
];

const VOLUNTEER_CATEGORIES = [
  { id: 'ALL', label: 'All' },
  { id: 'TASKS', label: 'Tasks' },
  { id: 'PICKUP', label: 'Pickup' },
  { id: 'DELIVERY', label: 'Delivery' },
  { id: 'SYSTEM', label: 'System' },
];

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [activeCategory, setActiveCategory] = useState('ALL');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchNotifications = useCallback(async () => {
    try {
      setError(null);
      const res = await notificationService.getMyNotifications();
      setNotifications(res?.notifications || []);
      setUnreadCount(res?.unreadCount || 0);
    } catch (err) {
      console.warn('[Notifications] Failed to load:', err.message);
      setError(err.message || 'Unable to load notifications. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.warn('Failed to mark all as read:', err.message);
    }
  };

  const handleNotificationPress = async (item) => {
    try {
      if (!item.isRead) {
        await notificationService.markAsRead(item._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }

      if (item.relatedDonation?._id || item.relatedDonation) {
        const donationId = item.relatedDonation._id || item.relatedDonation;
        router.push(`/donation/${donationId}`);
      } else if (item.type?.includes('REQUEST') || item.relatedRequest) {
        router.push('/(tabs)/activity');
      }
    } catch (e) {}
  };

  const getIconForType = (type) => {
    const t = (type || '').toUpperCase();
    if (t.includes('REQUEST')) {
      return (
        <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
          <HeartHandshake size={18} color="#D97706" />
        </View>
      );
    }
    if (t.includes('PICKUP') || t.includes('TASK') || t.includes('DELIVER') || t.includes('COLLECT')) {
      return (
        <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
          <Truck size={18} color="#15803D" />
        </View>
      );
    }
    if (t.includes('DONATION')) {
      return (
        <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
          <Utensils size={18} color="#15803D" />
        </View>
      );
    }
    return (
      <View style={[styles.iconBox, { backgroundColor: '#EDE9FE' }]}>
        <Info size={18} color="#7C3AED" />
      </View>
    );
  };

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      const diffMs = Date.now() - d.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 5) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch (e) {
      return '';
    }
  };

  const isNgo = user?.role === 'recipient';
  const isVolunteer = user?.role === 'volunteer';
  const categories = isNgo
    ? NGO_CATEGORIES
    : isVolunteer
    ? VOLUNTEER_CATEGORIES
    : DONOR_CATEGORIES;

  // Filter by category
  const filteredList = notifications.filter((item) => {
    if (activeCategory === 'ALL') return true;
    const t = (item.type || '').toUpperCase();
    if (activeCategory === 'REQUESTS') return t.includes('REQUEST');
    if (activeCategory === 'TASKS') return t.includes('TASK');
    if (activeCategory === 'DONATIONS') return t.includes('DONATION');
    if (activeCategory === 'COLLECTIONS') return t.includes('PICKUP') || t.includes('COLLECT') || t.includes('TASK') || t.includes('DONATION');
    if (activeCategory === 'DISTRIBUTION') return t.includes('DELIVER') || t.includes('DISTRIBUT');
    if (activeCategory === 'PICKUP' || activeCategory === 'PICKUPS') return t.includes('PICKUP') || t.includes('TASK') || t.includes('COLLECT');
    if (activeCategory === 'DELIVERY') return t.includes('DELIVER') || t.includes('TRANSIT');
    if (activeCategory === 'SYSTEM') return !t.includes('REQUEST') && !t.includes('PICKUP') && !t.includes('DONATION') && !t.includes('DELIVER') && !t.includes('TASK');
    return true;
  });

  const markAllAction = unreadCount > 0 ? (
    <TouchableOpacity style={styles.markAllBtn} onPress={handleMarkAllRead}>
      <CheckCheck size={14} color={COLORS.primaryDark} style={{ marginRight: 4 }} />
      <Text style={styles.markAllText}>Mark all</Text>
    </TouchableOpacity>
  ) : null;

  return (
    <View style={styles.container}>
      {isNgo ? (
        <NgoHeader
          variant="page"
          title="Notifications"
          subtitle="Stay connected with every step of your food-sharing journey."
          showBadge={true}
          showNotifications={false}
          showDrawer={true}
          rightAction={markAllAction}
        />
      ) : isVolunteer ? (
        <VolunteerHeader
          variant="page"
          title="Notifications"
          subtitle="Updates on active missions, pickups, and deliveries."
          showBadge={true}
          showNotifications={false}
          showDrawer={true}
          rightAction={markAllAction}
        />
      ) : (
        <DonorHeader
          variant="page"
          title="Notifications"
          subtitle="Stay updated on requests and delivery progress."
          showBadge={true}
          showNotifications={false}
          showDrawer={true}
          rightAction={markAllAction}
        />
      )}

      {/* Category Filter Pills */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {categories.map((c) => {
            const isSel = activeCategory === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.pill, isSel && styles.pillActive]}
                onPress={() => setActiveCategory(c.id)}
              >
                <Text style={[styles.pillText, isSel && styles.pillTextActive]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Notifications List */}
      {loading ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading notifications...</Text>
        </View>
      ) : error ? (
        <View style={styles.listContent}>
          <View style={styles.emptyCard}>
            <View style={[styles.emptyBellCircle, { backgroundColor: '#FEE2E2' }]}>
              <AlertCircle size={34} color="#DC2626" strokeWidth={2.2} />
            </View>
            <Text style={styles.emptyTitle}>Unable to load notifications</Text>
            <Text style={styles.emptySub}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                fetchNotifications();
              }}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => item._id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            /* Empty state required by prompt */
            <View style={styles.emptyCard}>
              <View style={styles.emptyBellCircle}>
                <Bell size={36} color={COLORS.primary} strokeWidth={2.2} />
              </View>
              <Text style={styles.emptyTitle}>All caught up!</Text>
              <Text style={styles.emptySub}>
                You will receive updates here when requests are created, accepted, or delivered.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isUnread = !item.isRead;
            const relatedTitle = item.relatedDonation?.title;

            return (
              <TouchableOpacity
                style={[styles.notifCard, isUnread && styles.notifCardUnread]}
                onPress={() => handleNotificationPress(item)}
                activeOpacity={0.88}
              >
                {getIconForType(item.type)}

                <View style={styles.notifBody}>
                  <View style={styles.titleRow}>
                    <Text
                      style={[styles.notifTitle, isUnread && styles.notifTitleUnread]}
                      numberOfLines={1}
                    >
                      {item.title || 'Notification'}
                    </Text>
                    {isUnread && <View style={styles.unreadDot} />}
                  </View>

                  <Text style={styles.notifDesc} numberOfLines={2}>
                    {item.message || item.description || ''}
                  </Text>

                  <View style={styles.metaRow}>
                    <Text style={styles.timestamp}>
                      {formatTimestamp(item.createdAt)}
                    </Text>

                    {relatedTitle ? (
                      <View style={styles.relatedRefBadge}>
                        <Package size={11} color={COLORS.primaryDark} style={{ marginRight: 3 }} />
                        <Text style={styles.relatedRefText} numberOfLines={1}>
                          {relatedTitle}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <ChevronRight size={16} color={COLORS.textMuted} style={{ alignSelf: 'center', marginLeft: 6 }} />
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  markAllText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  filterBar: {
    backgroundColor: COLORS.background,
    paddingVertical: SPACING.sm,
  },
  filterScroll: {
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  pillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: 4,
    paddingBottom: SPACING.xxl * 2,
  },
  centerLoading: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.xl,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  emptyBellCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: SPACING.md,
  },
  retryBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  notifCardUnread: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBody: {
    flex: 1,
    marginLeft: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  notifTitleUnread: {
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#15803D',
    marginLeft: 6,
  },
  notifDesc: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  timestamp: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  relatedRefBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    maxWidth: 160,
  },
  relatedRefText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
});
