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
  Truck,
  CheckCircle2,
  Clock,
  Users,
  MapPin,
  ArrowRight,
  Sparkles,
  Heart,
  AlertCircle,
  Compass,
  Utensils,
  Map,
  ShieldCheck,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { volunteerService } from '../services/volunteerService';
import { notificationService } from '../services/notificationService';
import VolunteerHeader from './VolunteerHeader';

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80';

export default function VolunteerHomeDashboard() {
  const router = useRouter();
  const { user } = useAuth();

  const [availableTasks, setAvailableTasks] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [stats, setStats] = useState({});
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const [availRes, myRes, statsRes, notifRes] = await Promise.all([
        volunteerService.getAvailableTasks().catch(() => ({ tasks: [] })),
        volunteerService.getMyTasks().catch(() => ({ tasks: [] })),
        volunteerService.getVolunteerStats().catch(() => ({ stats: {} })),
        notificationService.getMyNotifications().catch(() => ({ unreadCount: 0 })),
      ]);
      setAvailableTasks(availRes?.tasks || []);
      setMyTasks(myRes?.tasks || []);
      setStats(statsRes?.stats || {});
      setUnreadCount(notifRes?.unreadCount || 0);
    } catch (err) {
      setError(err.message || 'Unable to load volunteer dashboard.');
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

  const activeMissions = myTasks.filter((t) =>
    ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR', 'PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(t.status)
  );
  const currentActiveMission = activeMissions.length > 0 ? activeMissions[0] : null;

  const completedTasks = myTasks.filter((t) => t.status === 'DELIVERED');
  const peopleHelped =
    stats?.peopleHelped ??
    completedTasks.reduce((sum, t) => sum + (t.donation?.peopleServed || 0), 0);
  const totalKm = stats?.totalKm ?? 0;

  return (
    <View style={styles.container}>
      <VolunteerHeader variant="brand" unreadCount={unreadCount} />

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
        {/* Hero Banner */}
        <View style={styles.heroCard}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?w=1000&auto=format&fit=crop&q=80',
            }}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroOverlay}>
            <Text style={styles.heroHeading}>Be Someone's Reason to Smile Today.</Text>
            <TouchableOpacity
              style={styles.heroCta}
              onPress={() => router.push('/(tabs)/donations')}
              activeOpacity={0.9}
            >
              <Text style={styles.heroCtaText}>Find Available Tasks</Text>
              <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading rescue opportunities...</Text>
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
            {/* Statistics 4-Card Row */}
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Utensils size={18} color="#15803D" />
                </View>
                <Text style={styles.statValue}>{myTasks.length}</Text>
                <Text style={styles.statLabel}>Tasks</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <CheckCircle2 size={18} color="#15803D" />
                </View>
                <Text style={styles.statValue}>{completedTasks.length}</Text>
                <Text style={styles.statLabel}>Completed</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Users size={18} color="#15803D" />
                </View>
                <Text style={styles.statValue}>{peopleHelped}</Text>
                <Text style={styles.statLabel}>Meals Helped</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <MapPin size={18} color="#15803D" />
                </View>
                <Text style={styles.statValue}>{totalKm} km</Text>
                <Text style={styles.statLabel}>Travelled</Text>
              </View>
            </View>

            {/* Section: Active Mission */}
            <View style={styles.activeMissionSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Active Mission</Text>
                {currentActiveMission && (
                  <TouchableOpacity
                    onPress={() => router.push(`/task/${currentActiveMission._id}`)}
                  >
                    <Text style={styles.viewDetailsLink}>View Details →</Text>
                  </TouchableOpacity>
                )}
              </View>

              {currentActiveMission ? (
                <TouchableOpacity
                  style={styles.activeMissionCard}
                  onPress={() => router.push(`/task/${currentActiveMission._id}`)}
                  activeOpacity={0.9}
                >
                  <View style={styles.activeMissionMainRow}>
                    <Image
                      source={{
                        uri:
                          currentActiveMission.donation?.images?.[0] ||
                          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
                      }}
                      style={styles.missionFoodThumb}
                    />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={styles.missionTitleHeader}>
                        <Text style={styles.missionFoodTitle} numberOfLines={1}>
                          {currentActiveMission.donation?.title || 'Food Rescue'}
                        </Text>
                        <View style={styles.onTheWayPill}>
                          <Text style={styles.onTheWayText}>
                            {currentActiveMission.status.replace(/_/g, ' ')}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.missionFromText} numberOfLines={1}>
                        from{' '}
                        {currentActiveMission.donation?.donor?.organizationName ||
                          currentActiveMission.donation?.donor?.name ||
                          'Food Donor'}
                      </Text>
                      <Text style={styles.missionToText} numberOfLines={1}>
                        to{' '}
                        {currentActiveMission.request?.recipient?.organizationName ||
                          currentActiveMission.request?.recipient?.name ||
                          'Recipient NGO'}
                      </Text>
                      <Text style={styles.missionTimeText}>
                        {currentActiveMission.acceptedAt
                          ? `Accepted ${new Date(currentActiveMission.acceptedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Active Mission'}
                      </Text>
                    </View>
                  </View>

                  {/* 3-Step Tracker */}
                  <View style={styles.trackerRow}>
                    <View style={styles.trackerStep}>
                      <View
                        style={[
                          styles.trackerDot,
                          { backgroundColor: '#15803D' },
                        ]}
                      >
                        <CheckCircle2 size={12} color="#FFFFFF" />
                      </View>
                      <Text style={[styles.trackerLabel, { color: '#15803D' }]}>
                        Pickup
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.trackerLine,
                        {
                          backgroundColor:
                            currentActiveMission.status === 'PICKED_UP'
                              ? '#15803D'
                              : '#E2E8F0',
                        },
                      ]}
                    />

                    <View style={styles.trackerStep}>
                      <View
                        style={[
                          styles.trackerDot,
                          {
                            backgroundColor:
                              currentActiveMission.status === 'PICKED_UP'
                                ? '#15803D'
                                : '#DCFCE7',
                          },
                        ]}
                      >
                        <Truck
                          size={11}
                          color={
                            currentActiveMission.status === 'PICKED_UP'
                              ? '#FFFFFF'
                              : '#15803D'
                          }
                        />
                      </View>
                      <Text
                        style={[
                          styles.trackerLabel,
                          currentActiveMission.status === 'PICKED_UP' && {
                            color: '#15803D',
                            fontWeight: '800',
                          },
                        ]}
                      >
                        En Route
                      </Text>
                    </View>

                    <View style={styles.trackerLine} />

                    <View style={styles.trackerStep}>
                      <View
                        style={[
                          styles.trackerDot,
                          { backgroundColor: '#F1F5F9' },
                        ]}
                      >
                        <View style={styles.trackerInnerPending} />
                      </View>
                      <Text style={styles.trackerLabel}>Delivery</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ) : (
                <View style={styles.noActiveCard}>
                  <Text style={styles.noActiveTitle}>No active mission in progress</Text>
                  <Text style={styles.noActiveSub}>
                    Claim an available pickup to help deliver hope today!
                  </Text>
                  <TouchableOpacity
                    style={styles.noActiveCta}
                    onPress={() => router.push('/(tabs)/donations')}
                  >
                    <Text style={styles.noActiveCtaText}>Explore Available Tasks</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Motivational Quote Banner */}
            <View style={styles.quoteCard}>
              <Text style={styles.quoteText}>
                Small Journeys. Bigger Impact. Every Meal Matters. ❤️
              </Text>
            </View>

            {/* Section: Nearby Opportunities */}
            <View style={[styles.sectionHeader, { marginTop: SPACING.md }]}>
              <View>
                <Text style={styles.sectionTitle}>Nearby Opportunities</Text>
                <Text style={styles.sectionSub}>Someone is waiting for the meal you're delivering.</Text>
              </View>
              <TouchableOpacity
                style={styles.seeAllBtn}
                onPress={() => router.push('/(tabs)/donations')}
              >
                <Text style={styles.seeAllText}>Explore All</Text>
                <ArrowRight size={14} color={COLORS.primary} style={{ marginLeft: 3 }} />
              </TouchableOpacity>
            </View>

            {availableTasks.length === 0 ? (
              <View style={styles.emptyCard}>
                <CheckCircle2 size={30} color={COLORS.primary} style={{ marginBottom: 8 }} />
                <Text style={styles.emptyTitle}>All deliveries covered right now!</Text>
                <Text style={styles.emptySub}>
                  Great job! Pull down to refresh or check back as donors list new meals.
                </Text>
              </View>
            ) : (
              availableTasks.slice(0, 4).map((task) => {
                const donation = task.donation || {};
                const donorName = donation.donor?.organizationName || donation.donor?.name || 'Local Donor';
                const ngoName = task.recipientContact?.name || 'Local Community Shelter';

                return (
                  <View key={task._id} style={styles.taskCard}>
                    <View style={styles.taskTopRow}>
                      <Image
                        source={{
                          uri: donation.images?.[0] || DEFAULT_FOOD_IMG,
                        }}
                        style={styles.taskImage}
                        resizeMode="cover"
                      />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.taskTitle} numberOfLines={1}>
                          {donation.title || 'Food Donation'}
                        </Text>
                        <Text style={styles.taskDonor} numberOfLines={1}>
                          From: {donorName}
                        </Text>
                        <Text style={styles.taskNgo} numberOfLines={1}>
                          To: {ngoName}
                        </Text>
                        <View style={styles.taskPillRow}>
                          <Text style={styles.taskPill}>
                            {donation.quantity} {donation.unit || 'servings'}
                          </Text>
                          <Text style={styles.taskPill}>
                            ~{donation.peopleServed || 10} servings
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.taskLocBox}>
                      <MapPin size={13} color={COLORS.textSecondary} style={{ marginRight: 6 }} />
                      <Text style={styles.taskLocText} numberOfLines={1}>
                        Pickup: {task.pickupAddress}
                      </Text>
                    </View>

                    <View style={styles.taskActionRow}>
                      <TouchableOpacity
                        style={styles.acceptTaskBtn}
                        onPress={() => router.push(`/task/${task._id}`)}
                      >
                        <Text style={styles.acceptTaskText}>Accept Mission →</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}

            {/* Motivational Banner */}
            <View style={styles.motivationalCard}>
              <Heart size={20} color="#FFFFFF" fill="#FFFFFF" style={{ marginBottom: 6 }} />
              <Text style={styles.motivationalTitle}>
                "Every mile you travel brings hope closer."
              </Text>
              <Text style={styles.motivationalSub}>
                Thank you for being the bridge between surplus food and hungry people.
              </Text>
            </View>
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
    backgroundColor: 'rgba(20, 83, 45, 0.74)',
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
  activeMissionSection: {
    marginBottom: SPACING.md,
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
  viewDetailsLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  activeMissionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    ...SHADOWS.md,
  },
  missionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  missionIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  missionFoodTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  missionSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  activeStatusPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activeStatusText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  activeMissionMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  missionFoodThumb: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
  },
  missionTitleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  missionFromText: {
    fontSize: 12,
    color: '#64748B',
  },
  missionToText: {
    fontSize: 12,
    color: '#64748B',
  },
  missionTimeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803D',
    marginTop: 2,
  },
  onTheWayPill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  onTheWayText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#15803D',
  },
  trackerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 4,
  },
  trackerStep: {
    alignItems: 'center',
  },
  trackerDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  trackerLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  trackerLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 8,
    marginBottom: 14,
  },
  trackerInnerPending: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#94A3B8',
  },
  quoteCard: {
    backgroundColor: '#DCFCE7',
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  quoteText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#14532D',
    textAlign: 'center',
  },
  noActiveCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: SPACING.md,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  noActiveTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#172033',
    marginBottom: 4,
  },
  noActiveSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 10,
  },
  noActiveCta: {
    backgroundColor: '#15803D',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  noActiveCtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  locationBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    gap: 4,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  viewRouteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 10,
    marginTop: 12,
  },
  viewRouteText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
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
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  taskTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taskImage: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  taskDonor: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  taskNgo: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  taskPillRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  taskPill: {
    backgroundColor: '#F1F5F9',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  taskLocBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 10,
    marginTop: 10,
  },
  taskLocText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  taskActionRow: {
    marginTop: 10,
  },
  acceptTaskBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 9,
    alignItems: 'center',
  },
  acceptTaskText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  motivationalCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 22,
    padding: SPACING.lg,
    alignItems: 'center',
    marginTop: SPACING.md,
    ...SHADOWS.sm,
  },
  motivationalTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  motivationalSub: {
    color: '#DCFCE7',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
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
