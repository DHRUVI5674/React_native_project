import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Utensils,
  Clock,
  PackageCheck,
  Users,
  MapPin,
  ArrowRight,
  Sparkles,
  Heart,
  CheckCircle2,
  AlertCircle,
  Compass,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { donationService } from '../services/donationService';
import { requestService } from '../services/requestService';
import { notificationService } from '../services/notificationService';
import NgoHeader from './NgoHeader';

const CATEGORY_IMAGES = {
  cooked_meals:
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=900&auto=format&fit=crop&q=80',
  raw_ingredients:
    'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=900&auto=format&fit=crop&q=80',
  packaged_food:
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80',
  fruits_vegetables:
    'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=900&auto=format&fit=crop&q=80',
  bakery_items:
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=900&auto=format&fit=crop&q=80',
};

const getFoodImage = (donation) => {
  if (donation?.images && donation.images.length > 0 && donation.images[0]) {
    return donation.images[0];
  }
  return CATEGORY_IMAGES[donation?.category] || CATEGORY_IMAGES.cooked_meals;
};

const formatExpiry = (expiryDate) => {
  if (!expiryDate) return 'Today';
  const diffMs = new Date(expiryDate) - new Date();
  if (diffMs <= 0) return 'Expiring soon';
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `${mins}m left`;
  }
  if (diffHours < 24) return `${diffHours}h left`;
  return `${Math.floor(diffHours / 24)}d left`;
};

export default function NgoHomeDashboard() {
  const router = useRouter();
  const { user } = useAuth();

  const [availableDonations, setAvailableDonations] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const [availRes, reqRes, notifRes] = await Promise.all([
        donationService.getDonations({ status: 'AVAILABLE', limit: 8 }),
        requestService.getMyRequests(),
        notificationService.getMyNotifications().catch(() => ({ unreadCount: 0 })),
      ]);
      setAvailableDonations(availRes?.donations || []);
      setMyRequests(reqRes?.requests || []);
      setUnreadCount(notifRes?.unreadCount || 0);
    } catch (err) {
      setError(err.message || 'Unable to load NGO dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const activeRequestsCount = myRequests.filter((r) =>
    ['PENDING', 'ACCEPTED', 'ASSIGNED', 'PICKED_UP'].includes(r.status)
  ).length;
  const completedRequests = myRequests.filter((r) => r.status === 'DELIVERED');
  const mealsCollected = completedRequests.reduce(
    (sum, r) => sum + (r.requestedQuantity || 0),
    0
  );
  const peopleServed = completedRequests.reduce(
    (sum, r) => sum + (r.peopleToFeed || 0),
    0
  );

  const recentActivities = myRequests.slice(0, 4);

  return (
    <View style={styles.container}>
      <NgoHeader variant="brand" unreadCount={unreadCount} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Emotional Hero Banner */}
        <View style={styles.heroCard}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?w=1000&auto=format&fit=crop&q=80',
            }}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroOverlay}>
            <View style={styles.heroPill}>
              <Sparkles size={12} color="#FFFFFF" style={{ marginRight: 5 }} />
              <Text style={styles.heroPillText}>COMMUNITY FOOD RESCUE</Text>
            </View>
            <Text style={styles.heroHeading}>Every meal brings hope.</Text>
            <Text style={styles.heroDesc}>
              Discover surplus food, bring communities together, and turn extra meals into meaningful moments.
            </Text>
            <TouchableOpacity
              style={styles.heroCta}
              onPress={() => router.push('/(tabs)/donations')}
              activeOpacity={0.9}
            >
              <Compass size={17} color={COLORS.primaryDark} style={{ marginRight: 7 }} />
              <Text style={styles.heroCtaText}>Explore Available Food</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading fresh food & community updates...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <AlertCircle size={32} color={COLORS.danger} style={{ marginBottom: 8 }} />
            <Text style={styles.errorTitle}>Could not load dashboard</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                loadDashboard();
              }}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* 4 Statistics Cards (2x2 Grid) */}
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Utensils size={19} color={COLORS.primary} />
                </View>
                <Text style={styles.statValue}>{availableDonations.length}</Text>
                <Text style={styles.statLabel}>Available Food</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Clock size={19} color="#D97706" />
                </View>
                <Text style={styles.statValue}>{activeRequestsCount}</Text>
                <Text style={styles.statLabel}>Active Requests</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#DBEAFE' }]}>
                  <PackageCheck size={19} color="#2563EB" />
                </View>
                <Text style={styles.statValue}>{mealsCollected}</Text>
                <Text style={styles.statLabel}>Meals Collected</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#FCE7F3' }]}>
                  <Users size={19} color="#DB2777" />
                </View>
                <Text style={styles.statValue}>{peopleServed}</Text>
                <Text style={styles.statLabel}>People Served</Text>
              </View>
            </View>

            {/* Fresh Available Donations */}
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Fresh Available Donations</Text>
                <Text style={styles.sectionSub}>One small act. One full stomach.</Text>
              </View>
              <TouchableOpacity
                style={styles.seeAllBtn}
                onPress={() => router.push('/(tabs)/donations')}
              >
                <Text style={styles.seeAllText}>Browse All</Text>
                <ArrowRight size={14} color={COLORS.primary} style={{ marginLeft: 3 }} />
              </TouchableOpacity>
            </View>

            {availableDonations.length === 0 ? (
              <View style={styles.emptyCard}>
                <Utensils size={30} color={COLORS.primary} style={{ marginBottom: 8 }} />
                <Text style={styles.emptyTitle}>No surplus food posted right now</Text>
                <Text style={styles.emptySub}>
                  Pull down to refresh or check back soon for fresh local donations.
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.horizontalList}
              >
                {availableDonations.map((item) => {
                  const donorName =
                    item.donor?.organizationName || item.donor?.name || 'Local Donor';
                  const remaining =
                    (item.quantity || 0) - (item.claimedQuantity || 0);
                  const distanceText = item.distanceKm
                    ? `${item.distanceKm} km`
                    : 'Nearby';

                  return (
                    <TouchableOpacity
                      key={item._id}
                      style={styles.foodCard}
                      onPress={() => router.push(`/donation/${item._id}`)}
                      activeOpacity={0.9}
                    >
                      <View style={styles.foodImageWrap}>
                        <Image
                          source={{ uri: getFoodImage(item) }}
                          style={styles.foodImage}
                          resizeMode="cover"
                        />
                        <View style={styles.availBadge}>
                          <Text style={styles.availBadgeText}>AVAILABLE</Text>
                        </View>
                        <View
                          style={[
                            styles.vegBadge,
                            { borderColor: item.isVegetarian ? '#16A34A' : '#DC2626' },
                          ]}
                        >
                          <View
                            style={[
                              styles.vegDot,
                              { backgroundColor: item.isVegetarian ? '#16A34A' : '#DC2626' },
                            ]}
                          />
                        </View>
                      </View>

                      <View style={styles.foodBody}>
                        <Text style={styles.foodTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.foodDonor} numberOfLines={1}>
                          {donorName}
                        </Text>

                        <View style={styles.foodMetaRow}>
                          <Text style={styles.foodMetaChip}>
                            {remaining > 0 ? remaining : item.quantity} {item.unit || 'servings'}
                          </Text>
                          <Text style={styles.foodMetaChip}>
                            ~{item.peopleServed || 10} servings
                          </Text>
                        </View>

                        <View style={styles.foodFooterRow}>
                          <View style={styles.footerItem}>
                            <MapPin size={12} color={COLORS.textSecondary} />
                            <Text style={styles.footerText}>{distanceText}</Text>
                          </View>
                          <View style={styles.footerItem}>
                            <Clock size={12} color="#D97706" />
                            <Text style={[styles.footerText, { color: '#D97706' }]}>
                              {formatExpiry(item.expiryTime)}
                            </Text>
                          </View>
                        </View>

                        <TouchableOpacity
                          style={styles.viewDetailsBtn}
                          onPress={() => router.push(`/donation/${item._id}`)}
                        >
                          <Text style={styles.viewDetailsText}>View Details</Text>
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Emotional Community Section */}
            <View style={styles.communityBanner}>
              <Image
                source={{
                  uri: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=1000&auto=format&fit=crop&q=80',
                }}
                style={styles.communityImage}
                resizeMode="cover"
              />
              <View style={styles.communityOverlay}>
                <View style={styles.communityIconRow}>
                  <Heart size={16} color="#FFFFFF" fill="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.communityTag}>TOGETHER WE NOURISH</Text>
                </View>
                <Text style={styles.communityHeading}>
                  Good food deserves a second chance.
                </Text>
                <Text style={styles.communityDesc}>
                  Every donation you collect is an opportunity to bring happiness to someone who needs it.
                </Text>
              </View>
            </View>

            {/* Recent Activity */}
            <View style={[styles.sectionHeader, { marginTop: SPACING.md }]}>
              <Text style={styles.sectionTitle}>Recent Activity</Text>
              <TouchableOpacity
                style={styles.seeAllBtn}
                onPress={() => router.push('/(tabs)/activity')}
              >
                <Text style={styles.seeAllText}>My Requests</Text>
                <ArrowRight size={14} color={COLORS.primary} style={{ marginLeft: 3 }} />
              </TouchableOpacity>
            </View>

            {recentActivities.length === 0 ? (
              <View style={styles.emptyCard}>
                <CheckCircle2 size={28} color={COLORS.primary} style={{ marginBottom: 6 }} />
                <Text style={styles.emptyTitle}>No collection activity yet</Text>
                <Text style={styles.emptySub}>
                  Request available food donations to start serving your community.
                </Text>
              </View>
            ) : (
              recentActivities.map((req) => {
                const statusInfo = COLORS.status[req.status] || {
                  bg: '#F1F5F9',
                  text: COLORS.textSecondary,
                  label: req.status,
                };
                return (
                  <TouchableOpacity
                    key={req._id}
                    style={styles.activityCard}
                    onPress={() => router.push('/(tabs)/activity')}
                    activeOpacity={0.85}
                  >
                    <View style={styles.activityIcon}>
                      <PackageCheck size={18} color={COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.activityTitle} numberOfLines={1}>
                        {req.donation?.title || 'Food Collection Request'}
                      </Text>
                      <Text style={styles.activitySub} numberOfLines={1}>
                        {req.requestedQuantity} {req.donation?.unit || 'servings'} •{' '}
                        {new Date(req.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </Text>
                    </View>
                    <View style={[styles.statusPill, { backgroundColor: statusInfo.bg }]}>
                      <Text style={[styles.statusPillText, { color: statusInfo.text }]}>
                        {statusInfo.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl * 2,
  },
  heroCard: {
    height: 215,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 83, 45, 0.72)',
    padding: SPACING.lg,
    justifyContent: 'flex-end',
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginBottom: 8,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  heroHeading: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroDesc: {
    color: '#DCFCE7',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
    marginBottom: 12,
  },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: RADIUS.full,
    ...SHADOWS.sm,
  },
  heroCtaText: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: '800',
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  errorSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: RADIUS.full,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  statIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  horizontalList: {
    paddingRight: SPACING.md,
    paddingBottom: 6,
  },
  foodCard: {
    width: 245,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginRight: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  foodImageWrap: {
    height: 132,
    position: 'relative',
  },
  foodImage: {
    width: '100%',
    height: '100%',
  },
  availBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(21, 128, 61, 0.92)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  availBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  vegBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  foodBody: {
    padding: 12,
  },
  foodTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  foodDonor: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  foodMetaRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  foodMetaChip: {
    backgroundColor: '#F1F5F9',
    color: COLORS.textPrimary,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  foodFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 9,
    marginBottom: 10,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  viewDetailsBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  viewDetailsText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  communityBanner: {
    height: 165,
    borderRadius: 22,
    overflow: 'hidden',
    marginTop: SPACING.md,
    ...SHADOWS.sm,
  },
  communityImage: {
    width: '100%',
    height: '100%',
  },
  communityOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 83, 45, 0.76)',
    padding: SPACING.md,
    justifyContent: 'center',
  },
  communityIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  communityTag: {
    color: '#DCFCE7',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  communityHeading: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  communityDesc: {
    color: '#DCFCE7',
    fontSize: 12.5,
    lineHeight: 18,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  activityIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  activitySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginLeft: 8,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptySub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
});
