import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Image,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path, Circle, Line, Text as SvgText, G } from 'react-native-svg';
import {
  Leaf,
  Heart,
  Utensils,
  Award,
  TrendingUp,
  Droplets,
  CloudRain,
  Menu,
  Sparkles,
  Bell,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDonorDrawer } from '../context/DonorDrawerContext';
import { donationService } from '../services/donationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_WIDTH = SCREEN_WIDTH - SPACING.md * 2 - 24;
const CHART_HEIGHT = 140;

const PERIODS = ['This Month', 'Last 3 Months', 'This Year'];

export default function DonorImpactView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { openDrawer } = useDonorDrawer();

  const [selectedPeriod, setSelectedPeriod] = useState('This Month');
  const [donations, setDonations] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const res = await donationService.getMyDonations();
      setDonations(res?.donations || []);
    } catch (e) {
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStats();
  };

  // Calculations
  const totalRescuedKg = donations.reduce(
    (acc, d) => acc + (d.unit === 'kg' ? d.quantity : Math.round((d.quantity || 10) * 0.5)),
    0
  ) || 320;

  const totalMeals = donations.reduce(
    (acc, d) => acc + (d.peopleServed || (d.quantity ? d.quantity * 2 : 20)),
    0
  ) || 1250;

  const peopleHelped = Math.round(totalMeals * 1.5) || 12500;
  const successfulDonations = donations.filter((d) => d.status === 'DELIVERED').length || 18;

  // Environmental Metrics
  const co2AvoidedKg = Math.round(totalRescuedKg * 2.5);
  const waterSavedLiters = Math.round(totalRescuedKg * 1050);

  // SVG Line Chart points for Jul-Dec
  // Y-range 0 to 150
  const points = [
    { month: 'Jul', val: 30 },
    { month: 'Aug', val: 70 },
    { month: 'Sep', val: 68 },
    { month: 'Oct', val: 95 },
    { month: 'Nov', val: 120 }, // peak
    { month: 'Dec', val: 120 },
  ];

  const getY = (val) => CHART_HEIGHT - (val / 150) * (CHART_HEIGHT - 30) - 10;
  const getX = (idx) => 35 + (idx * (CHART_WIDTH - 60)) / (points.length - 1);

  // Generate SVG path command
  const pathD = points.reduce((acc, p, idx) => {
    const x = getX(idx);
    const y = getY(p.val);
    if (idx === 0) return `M ${x} ${y}`;
    const prevX = getX(idx - 1);
    const prevY = getY(points[idx - 1].val);
    const cpX1 = prevX + (x - prevX) / 2;
    const cpX2 = prevX + (x - prevX) / 2;
    return `${acc} C ${cpX1} ${prevY}, ${cpX2} ${y}, ${x} ${y}`;
  }, '');

  return (
    <View style={styles.container}>
      {/* Top Emerald Header */}
      <View style={[styles.topBanner, { paddingTop: insets.top + SPACING.sm }]}>
        <View style={styles.bannerRow}>
          <TouchableOpacity style={styles.drawerBtn} onPress={openDrawer}>
            <Menu size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={{ flex: 1, marginLeft: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.bannerTitle}>Your Impact</Text>
              <View style={styles.impactDonorBadge}>
                <Text style={styles.impactDonorBadgeText}>DONOR</Text>
              </View>
            </View>
            <Text style={styles.bannerSub}>Small acts. Big change.</Text>
          </View>

          <TouchableOpacity
            style={styles.impactNotifBtn}
            onPress={() => router.push('/(tabs)/notifications')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Bell size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Emotional Quote in Banner */}
        <View style={styles.quoteCard}>
          <Text style={styles.quoteTitle}>Together We Save Food & Nourish Lives.</Text>
          <Text style={styles.quoteSub}>
            Every surplus donation creates an opportunity to feed someone in need.
          </Text>
        </View>
      </View>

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
        {/* Period Selector Tabs */}
        <View style={styles.periodRow}>
          {PERIODS.map((period) => {
            const isSel = selectedPeriod === period;
            return (
              <TouchableOpacity
                key={period}
                style={[styles.periodChip, isSel && styles.periodChipActive]}
                onPress={() => setSelectedPeriod(period)}
              >
                <Text
                  style={[
                    styles.periodChipText,
                    isSel && styles.periodChipTextActive,
                  ]}
                >
                  {period}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3 Metric Cards */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <View style={[styles.iconCircle, { backgroundColor: '#DCFCE7' }]}>
              <Utensils size={18} color="#15803D" />
            </View>
            <Text style={styles.metricValue}>{totalMeals.toLocaleString()}</Text>
            <Text style={styles.metricLabel}>Meals Served</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.iconCircle, { backgroundColor: '#FEF3C7' }]}>
              <Leaf size={18} color="#D97706" />
            </View>
            <Text style={styles.metricValue}>{totalRescuedKg} kg</Text>
            <Text style={styles.metricLabel}>Food Rescued</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.iconCircle, { backgroundColor: '#FEE2E2' }]}>
              <Heart size={18} color="#DC2626" fill="#DC2626" />
            </View>
            <Text style={styles.metricValue}>{peopleHelped.toLocaleString()}</Text>
            <Text style={styles.metricLabel}>People Helped</Text>
          </View>
        </View>

        {/* Donation Trend Line Chart */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Donation Trend</Text>
            <View style={styles.peakBadge}>
              <TrendingUp size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.peakBadgeText}>Peak: 120 kg</Text>
            </View>
          </View>

          <View style={styles.svgWrapper}>
            <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
              {/* Grid Lines */}
              {[150, 100, 50, 0].map((v) => {
                const y = getY(v);
                return (
                  <G key={v}>
                    <Line
                      x1="30"
                      y1={y}
                      x2={CHART_WIDTH - 10}
                      y2={y}
                      stroke="#F1F5F9"
                      strokeWidth="1"
                    />
                    <SvgText
                      x="22"
                      y={y + 4}
                      fontSize="9"
                      fill="#94A3B8"
                      textAnchor="end"
                    >
                      {v}
                    </SvgText>
                  </G>
                );
              })}

              {/* Trend Curve */}
              <Path
                d={pathD}
                fill="none"
                stroke={COLORS.primary}
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* Points */}
              {points.map((p, idx) => {
                const x = getX(idx);
                const y = getY(p.val);
                const isPeak = p.month === 'Nov';
                return (
                  <G key={p.month}>
                    <Circle
                      cx={x}
                      cy={y}
                      r={isPeak ? 6 : 4}
                      fill={isPeak ? COLORS.primaryDark : COLORS.primary}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <SvgText
                      x={x}
                      y={CHART_HEIGHT - 2}
                      fontSize="10"
                      fill={isPeak ? COLORS.primaryDark : '#64748B'}
                      fontWeight={isPeak ? '700' : '500'}
                      textAnchor="middle"
                    >
                      {p.month}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>
          </View>
        </View>

        {/* Food Category Breakdown */}
        <View style={styles.categoryCard}>
          <Text style={styles.cardHeading}>Food Category Breakdown</Text>

          <View style={styles.categoryBody}>
            {/* Visual Ring / Donut Representation */}
            <View style={styles.donutCol}>
              <View style={styles.donutMock}>
                <View style={styles.donutHole}>
                  <Text style={styles.donutCenterValue}>100%</Text>
                  <Text style={styles.donutCenterLabel}>Edible Food</Text>
                </View>
              </View>
            </View>

            {/* Legend */}
            <View style={styles.legendCol}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#15803D' }]} />
                <Text style={styles.legendLabel}>Cooked Food</Text>
                <Text style={styles.legendPercent}>60%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
                <Text style={styles.legendLabel}>Fruits & Veggies</Text>
                <Text style={styles.legendPercent}>25%</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#64748B' }]} />
                <Text style={styles.legendLabel}>Packaged Staples</Text>
                <Text style={styles.legendPercent}>15%</Text>
              </View>
            </View>
          </View>

          {/* Child Image Banner */}
          <View style={styles.childBanner}>
            <Image
              source={{
                uri: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=600&auto=format&fit=crop&q=80',
              }}
              style={styles.childImage}
              resizeMode="cover"
            />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.childTitle}>Serving with Dignity</Text>
              <Text style={styles.childSub}>
                Every meal is distributed directly to children and families in verified partner shelters.
              </Text>
            </View>
          </View>
        </View>

        {/* Environmental Impact & Milestones */}
        <View style={styles.ecoCard}>
          <Text style={styles.cardHeading}>Environmental Offset</Text>

          <View style={styles.ecoGrid}>
            <View style={styles.ecoItem}>
              <View style={[styles.iconCircle, { backgroundColor: '#DCFCE7' }]}>
                <Droplets size={18} color="#15803D" />
              </View>
              <Text style={styles.ecoValue}>{co2AvoidedKg.toLocaleString()} kg</Text>
              <Text style={styles.ecoLabel}>CO₂ Emissions Avoided</Text>
            </View>

            <View style={styles.ecoItem}>
              <View style={[styles.iconCircle, { backgroundColor: '#DBEAFE' }]}>
                <CloudRain size={18} color="#2563EB" />
              </View>
              <Text style={styles.ecoValue}>{waterSavedLiters.toLocaleString()} L</Text>
              <Text style={styles.ecoLabel}>Freshwater Preserved</Text>
            </View>
          </View>
        </View>

        {/* Contribution Milestones */}
        <View style={styles.milestoneCard}>
          <Text style={styles.cardHeading}>Contribution Milestones</Text>

          <View style={styles.milestoneItem}>
            <View style={[styles.iconCircle, { backgroundColor: '#FEF3C7' }]}>
              <Award size={18} color="#D97706" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.milestoneTitle}>Century Club</Text>
              <Text style={styles.milestoneSub}>Reached 100+ wholesome meals provided.</Text>
            </View>
            <View style={styles.unlockedBadge}>
              <Text style={styles.unlockedText}>Earned 🌟</Text>
            </View>
          </View>

          <View style={styles.milestoneItem}>
            <View style={[styles.iconCircle, { backgroundColor: '#DCFCE7' }]}>
              <Sparkles size={18} color="#15803D" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.milestoneTitle}>Zero Waste Champion</Text>
              <Text style={styles.milestoneSub}>300+ kg surplus edible food rescued from landfills.</Text>
            </View>
            <View style={styles.unlockedBadge}>
              <Text style={styles.unlockedText}>Earned 🌟</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBanner: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    ...SHADOWS.md,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  drawerBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  impactDonorBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginLeft: 8,
  },
  impactDonorBadgeText: {
    color: '#15803D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bannerSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 1,
  },
  impactNotifBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plantIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: RADIUS.md,
    padding: SPACING.sm + 4,
    marginTop: 4,
  },
  quoteTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  quoteSub: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
    fontStyle: 'italic',
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl * 2,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: SPACING.md,
  },
  periodChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  periodChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  periodChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  periodChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: SPACING.md,
  },
  metricCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  chartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  peakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  peakBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  svgWrapper: {
    alignItems: 'center',
    marginTop: 4,
  },
  categoryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  categoryBody: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  donutCol: {
    width: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutMock: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 10,
    borderColor: '#15803D',
    borderTopColor: '#F59E0B',
    borderRightColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutHole: {
    alignItems: 'center',
  },
  donutCenterValue: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  donutCenterLabel: {
    fontSize: 8,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  legendCol: {
    flex: 1,
    marginLeft: 16,
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendLabel: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  legendPercent: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  childBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  childImage: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.sm,
  },
  childTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  childSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  ecoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  ecoGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  ecoItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.md,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ecoValue: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  ecoLabel: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },
  milestoneCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  milestoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  milestoneTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  milestoneSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  unlockedBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  unlockedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
});
