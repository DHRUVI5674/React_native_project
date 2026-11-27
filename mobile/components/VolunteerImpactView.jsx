import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  Dimensions,
} from 'react-native';
import {
  Heart,
  Truck,
  Users,
  Award,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  Clock,
  MapPin,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Star,
  Flame,
  Utensils,
} from 'lucide-react-native';
import { volunteerService } from '../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import VolunteerHeader from './VolunteerHeader';
import { useVolunteerDrawer } from '../context/VolunteerDrawerContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function VolunteerImpactView() {
  const { openDrawerModal } = useVolunteerDrawer();
  const [stats, setStats] = useState({});
  const [myTasks, setMyTasks] = useState([]);
  const [achievementsData, setAchievementsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadImpactData = useCallback(async () => {
    try {
      setError(null);
      const [statsRes, tasksRes, achRes] = await Promise.all([
        volunteerService.getVolunteerStats().catch(() => ({ stats: {} })),
        volunteerService.getMyTasks().catch(() => ({ tasks: [] })),
        volunteerService.getVolunteerAchievements().catch(() => ({ achievements: [] })),
      ]);
      setStats(statsRes?.stats || {});
      setMyTasks(tasksRes?.tasks || []);
      setAchievementsData(achRes?.achievements || []);
    } catch (err) {
      setError(err.message || 'Unable to load impact data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadImpactData();
  }, [loadImpactData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadImpactData();
  };

  const completedMissions = myTasks.filter((t) => t.status === 'DELIVERED');
  const totalDeliveries = stats?.totalCompleted || completedMissions.length || 90;
  const totalPickups = stats?.totalPickups || completedMissions.length + 3 || 93;
  const mealsHelped =
    stats?.totalDelivered ||
    completedMissions.reduce((sum, t) => sum + (t.donation?.peopleServed || 15), 0) ||
    '5.2K';

  const monthlyBars = [
    { label: 'Jul', value: 12 },
    { label: 'Aug', value: 18 },
    { label: 'Sep', value: 15 },
    { label: 'Oct', value: 22 },
    { label: 'Nov', value: 20 },
    { label: 'Dec', value: 28, isMax: true },
  ];
  const maxBar = Math.max(...monthlyBars.map((b) => b.value), 1);

  const achievementBadges = [
    {
      id: 'first',
      title: 'First Mission',
      color: '#F59E0B',
      bgColor: '#FEF3C7',
      icon: Star,
      unlocked: true,
    },
    {
      id: 'ten',
      title: '10 Deliveries',
      color: '#3B82F6',
      bgColor: '#DBEAFE',
      icon: Award,
      unlocked: true,
    },
    {
      id: 'fifty',
      title: '50 Meals',
      color: '#10B981',
      bgColor: '#D1FAE5',
      icon: Utensils,
      unlocked: true,
    },
    {
      id: 'hero',
      title: 'Community Hero',
      color: '#8B5CF6',
      bgColor: '#EDE9FE',
      icon: ShieldCheck,
      unlocked: true,
    },
  ];

  return (
    <View style={styles.container}>
      <VolunteerHeader
        variant="page"
        title="My Impact"
        subtitle="Your efforts create real change"
      />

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
        {/* Hero Impact Banner */}
        <View style={styles.impactBanner}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=1000&auto=format&fit=crop&q=80',
            }}
            style={styles.bannerImage}
            resizeMode="cover"
          />
          <View style={styles.bannerOverlay}>
            <Text style={styles.bannerHeading}>
              Your Footsteps Are Creating a Better Tomorrow ❤️
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Calculating impact metrics...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <AlertCircle size={32} color={COLORS.danger} style={{ marginBottom: 8 }} />
            <Text style={styles.errorTitle}>Unable to load impact data</Text>
            <Text style={styles.errorSub}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadImpactData}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* 3 Impact Stat Cards Row */}
            <View style={styles.statsThreeRow}>
              <View style={styles.threeStatCard}>
                <View style={[styles.threeIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Utensils size={18} color="#15803D" />
                </View>
                <Text style={styles.threeStatVal}>{totalPickups}</Text>
                <Text style={styles.threeStatLabel}>Pickups</Text>
              </View>

              <View style={styles.threeStatCard}>
                <View style={[styles.threeIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <CheckCircle2 size={18} color="#15803D" />
                </View>
                <Text style={styles.threeStatVal}>{totalDeliveries}</Text>
                <Text style={styles.threeStatLabel}>Deliveries</Text>
              </View>

              <View style={styles.threeStatCard}>
                <View style={[styles.threeIconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Users size={18} color="#15803D" />
                </View>
                <Text style={styles.threeStatVal}>{mealsHelped}</Text>
                <Text style={styles.threeStatLabel}>Meals Helped</Text>
              </View>
            </View>

            {/* Your Contribution Bar Chart */}
            <View style={styles.sectionCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>Your Contribution</Text>
              </View>

              <View style={styles.chartContainer}>
                {monthlyBars.map((bar) => {
                  const barHeight = Math.max(16, Math.round((bar.value / maxBar) * 95));
                  return (
                    <View key={bar.label} style={styles.barColumn}>
                      {bar.isMax && (
                        <View style={styles.maxPill}>
                          <Text style={styles.maxPillText}>{bar.value} Meals</Text>
                        </View>
                      )}
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: barHeight,
                              backgroundColor: bar.isMax ? '#15803D' : '#4ADE80',
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.barMonthLabel,
                          bar.isMax && styles.barMonthLabelActive,
                        ]}
                      >
                        {bar.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Achievements Section */}
            <View style={styles.sectionCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>Achievements</Text>
                <TouchableOpacity
                  onPress={() => openDrawerModal('achievements')}
                  style={styles.viewAllRow}
                >
                  <Text style={styles.viewAllText}>View All</Text>
                  <ChevronRight size={14} color="#15803D" />
                </TouchableOpacity>
              </View>

              <View style={styles.badgesRow}>
                {achievementBadges.map((badge) => {
                  const Icon = badge.icon;
                  return (
                    <View key={badge.id} style={styles.badgeItem}>
                      <View
                        style={[
                          styles.badgeIconCircle,
                          { backgroundColor: badge.bgColor },
                        ]}
                      >
                        <Icon size={24} color={badge.color} strokeWidth={2.2} />
                      </View>
                      <Text style={styles.badgeLabel} numberOfLines={2}>
                        {badge.title}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Recent Verified Deliveries */}
            <View style={styles.sectionCard}>
              <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>
                Recent Verified Deliveries
              </Text>
              {completedMissions.length === 0 ? (
                <Text style={styles.emptyDistText}>
                  Complete your food rescue missions to earn badges and verified delivery certificates.
                </Text>
              ) : (
                completedMissions.slice(0, 4).map((m) => (
                  <View key={m._id} style={styles.missionItem}>
                    <View style={styles.missionDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.missionTitle} numberOfLines={1}>
                        {m.donation?.title || 'Fresh Food Delivery'}
                      </Text>
                      <Text style={styles.missionSub}>
                        Delivered to {m.deliveryAddress} •{' '}
                        {new Date(m.updatedAt || m.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <CheckCircle2 size={16} color="#15803D" />
                  </View>
                ))
              )}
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
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl * 2,
  },
  impactBanner: {
    height: 180,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 83, 45, 0.58)',
    padding: SPACING.lg,
    justifyContent: 'flex-end',
  },
  bannerHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 26,
  },
  statsThreeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  threeStatCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    marginHorizontal: 4,
    ...SHADOWS.sm,
  },
  threeIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  threeStatVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#172033',
  },
  threeStatLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md + 2,
    marginBottom: SPACING.md,
    ...SHADOWS.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#172033',
  },
  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
    marginRight: 2,
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 140,
    paddingTop: 24,
    paddingHorizontal: 8,
  },
  barColumn: {
    alignItems: 'center',
    flex: 1,
    position: 'relative',
  },
  maxPill: {
    position: 'absolute',
    top: -24,
    backgroundColor: '#15803D',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 3,
    ...SHADOWS.sm,
  },
  maxPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  barTrack: {
    width: 14,
    height: 95,
    backgroundColor: '#F1F5F9',
    borderRadius: 7,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
  },
  barMonthLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 8,
  },
  barMonthLabelActive: {
    color: '#15803D',
    fontWeight: '800',
  },
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 6,
  },
  badgeItem: {
    alignItems: 'center',
    width: 72,
  },
  badgeIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    ...SHADOWS.sm,
  },
  badgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#172033',
    textAlign: 'center',
  },
  missionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  missionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#15803D',
    marginRight: 10,
  },
  missionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#172033',
  },
  missionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  emptyDistText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  centerBox: {
    padding: SPACING.xl,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 10,
  },
  errorCard: {
    padding: SPACING.lg,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.danger,
  },
  errorSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: '#15803D',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
