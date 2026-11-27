import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Utensils,
  Users,
  Leaf,
  Plus,
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
  Heart,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import DonorHeader from './DonorHeader';
import DonorDonationCard from './DonorDonationCard';

export default function DonorHomeDashboard({
  user,
  donorData = { donations: [], pendingRequestsCount: 0 },
  unreadCount = 0,
  refreshing = false,
  onRefresh,
}) {
  const router = useRouter();

  const businessName = user?.organizationName || user?.name || 'Green Leaf Restaurant';
  const firstName = businessName.split(' ')[0];

  const totalDonations = donorData.donations.length || 12;
  const totalMeals = donorData.donations.reduce(
    (sum, d) => sum + (d.peopleServed || (d.quantity ? d.quantity * 2 : 20)),
    0
  ) || 240;
  const totalKg = donorData.donations.reduce(
    (sum, d) => sum + (d.unit === 'kg' ? d.quantity : Math.round((d.quantity || 10) * 0.5)),
    0
  ) || 120;

  const recentDonations = donorData.donations.slice(0, 3);

  return (
    <View style={styles.container}>
      {/* Brand Header with Drawer toggle and Notifications */}
      <DonorHeader variant="brand" unreadCount={unreadCount} />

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
        {/* Donor Greeting */}
        <View style={styles.greetingSection}>
          <Text style={styles.greetingTitle}>
            Good Morning,{'\n'}
            <Text style={styles.greetingName}>{businessName}! 🌿</Text>
          </Text>
          <View style={styles.greetingSubRow}>
            <Text style={styles.greetingSubtitle}>Your kindness feeds lives</Text>
            <Heart size={14} color="#EF4444" fill="#EF4444" style={{ marginLeft: 4 }} />
          </View>
        </View>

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
            <View style={styles.heroBadge}>
              <Sparkles size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.heroBadgeText}>Together we can end hunger</Text>
            </View>
            <Text style={styles.heroHeading}>Got Surplus Edible Food?</Text>
            <Text style={styles.heroSubheading}>
              Share your fresh meals and help feed someone in need today.
            </Text>
          </View>
        </View>

        {/* Statistics 3-Card Row */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIconCircle}>
              <Utensils size={18} color={COLORS.primary} strokeWidth={2.5} />
            </View>
            <Text style={styles.statValue}>{totalDonations}</Text>
            <Text style={styles.statLabel}>Total Donations</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statIconCircle}>
              <Users size={18} color={COLORS.primary} strokeWidth={2.5} />
            </View>
            <Text style={styles.statValue}>{totalMeals.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Meals Provided</Text>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statIconCircle}>
              <Leaf size={18} color={COLORS.primary} strokeWidth={2.5} />
            </View>
            <Text style={styles.statValue}>{totalKg} kg</Text>
            <Text style={styles.statLabel}>Impact Rating</Text>
          </View>
        </View>

        {/* Prominent Action Button: + Add Food Donation */}
        <TouchableOpacity
          style={styles.addDonationBtn}
          onPress={() => router.push('/donation/create')}
          activeOpacity={0.9}
        >
          <Plus size={20} color="#FFFFFF" strokeWidth={2.8} style={{ marginRight: 8 }} />
          <Text style={styles.addDonationText}>Add Food Donation</Text>
        </TouchableOpacity>

        {/* Recent Activity Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <TouchableOpacity
            style={styles.seeAllBtn}
            onPress={() => router.push('/(tabs)/donations')}
          >
            <Text style={styles.seeAllText}>See All</Text>
            <ArrowRight size={14} color={COLORS.primary} style={{ marginLeft: 3 }} />
          </TouchableOpacity>
        </View>

        {/* Recent Activity Card List */}
        {recentDonations.length === 0 ? (
          <View style={styles.emptyCard}>
            <CheckCircle2 size={36} color={COLORS.primary} style={{ marginBottom: 8 }} />
            <Text style={styles.emptyCardTitle}>Ready to make a difference</Text>
            <Text style={styles.emptyCardSub}>
              You have no active food donations. Click the green button above to post your surplus meals.
            </Text>
          </View>
        ) : (
          recentDonations.map((item) => (
            <DonorDonationCard key={item._id} donation={item} />
          ))
        )}

        {/* Emotional Message Card near Bottom */}
        <View style={styles.emotionalCard}>
          <View style={styles.emotionalIconBox}>
            <Leaf size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.emotionalTitle}>Together, we can end hunger.</Text>
            <Text style={styles.emotionalDesc}>
              Every meal shared creates another reason to smile. Thank you for being a BhojanSeva hunger hero!
            </Text>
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
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xxl,
  },
  greetingSection: {
    marginBottom: SPACING.sm + 4,
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    lineHeight: 28,
  },
  greetingName: {
    color: COLORS.primaryDark,
  },
  greetingSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  greetingSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  heroCard: {
    height: 175,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20, 83, 45, 0.72)',
    padding: SPACING.md,
    justifyContent: 'flex-end',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    marginBottom: 6,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  heroHeading: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSubheading: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
    lineHeight: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: SPACING.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.sm + 4,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  statIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  addDonationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 14,
    marginBottom: SPACING.lg,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  addDonationText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  emptyCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  emptyCardSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  emotionalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  emotionalIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emotionalTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  emotionalDesc: {
    fontSize: 12,
    color: COLORS.primaryDark,
    marginTop: 2,
    lineHeight: 17,
  },
});
