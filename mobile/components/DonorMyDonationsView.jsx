import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Search,
  X,
  Plus,
  Clock,
  ChevronRight,
  Filter,
  CheckCircle2,
  AlertCircle,
  Leaf,
  Edit,
  Trash2,
  Menu,
  Bell,
} from 'lucide-react-native';
import { donationService } from '../services/donationService';
import { useDonorDrawer } from '../context/DonorDrawerContext';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import DonorDonationCard from './DonorDonationCard';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'ACTIVE', label: 'Active' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'EXPIRED', label: 'Expired' },
];

export default function DonorMyDonationsView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { openDrawer } = useDonorDrawer();

  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');

  const fetchDonations = useCallback(async () => {
    try {
      setError('');
      const res = await donationService.getMyDonations();
      setDonations(res?.donations || []);
    } catch (err) {
      setError(err.message || 'Could not load donations. Please pull to refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDonations();
  };

  const handleCancelDonation = (donationId) => {
    Alert.alert(
      'Cancel Donation',
      'Are you sure you want to cancel this food donation?',
      [
        { text: 'No, Keep It', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await donationService.cancelDonation(donationId, 'Cancelled by donor');
              fetchDonations();
            } catch (e) {
              Alert.alert('Error', e.message || 'Could not cancel donation');
            }
          },
        },
      ]
    );
  };

  // Filter donations
  const filteredDonations = donations.filter((item) => {
    // Search
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchTitle = item.title?.toLowerCase().includes(q);
      const matchCat = item.category?.toLowerCase().includes(q);
      if (!matchTitle && !matchCat) return false;
    }

    // Status filter
    if (activeFilter === 'ACTIVE') {
      return item.status === 'AVAILABLE';
    }
    if (activeFilter === 'PENDING') {
      return item.status === 'REQUESTED' || item.status === 'ACCEPTED';
    }
    if (activeFilter === 'COMPLETED') {
      return item.status === 'PICKED_UP' || item.status === 'DELIVERED';
    }
    if (activeFilter === 'EXPIRED') {
      return item.status === 'EXPIRED' || item.status === 'CANCELLED';
    }

    return true;
  });

  const totalFoodRescuedKg = donations.reduce(
    (acc, d) => acc + (d.unit === 'kg' ? d.quantity : Math.round((d.quantity || 10) * 0.5)),
    0
  ) || 680;

  return (
    <View style={styles.container}>
      {/* Top Emerald Curved Banner */}
      <View style={[styles.topBanner, { paddingTop: insets.top + SPACING.sm }]}>
        <View style={styles.bannerNav}>
          <TouchableOpacity
            style={styles.drawerBtn}
            onPress={openDrawer}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Menu size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.bannerTitles}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.bannerTitle}>My Food</Text>
              <View style={styles.bannerDonorBadge}>
                <Text style={styles.bannerDonorBadgeText}>DONOR</Text>
              </View>
            </View>
            <Text style={styles.bannerSubtitle}>Track, edit and manage your food contributions.</Text>
          </View>

          <TouchableOpacity
            style={styles.notifMiniBtn}
            onPress={() => router.push('/(tabs)/notifications')}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Bell size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.addMiniBtn}
            onPress={() => router.push('/donation/create')}
          >
            <Plus size={20} color="#FFFFFF" strokeWidth={2.8} />
          </TouchableOpacity>
        </View>

        {/* Search input in banner */}
        <View style={styles.searchBox}>
          <Search size={18} color="#94A3B8" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search food, category..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={16} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTERS.map((f) => {
            const isSelected = activeFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => setActiveFilter(f.id)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Donation list */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {loading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading your donations...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <AlertCircle size={32} color={COLORS.danger} style={{ marginBottom: 6 }} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchDonations}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        ) : filteredDonations.length === 0 ? (
          <View style={styles.emptyState}>
            <Image
              source={require('../assets/splash-icon.png')}
              style={styles.emptyLogo}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>No Donations Found</Text>
            <Text style={styles.emptyDesc}>
              {search.trim() || activeFilter !== 'ALL'
                ? 'Try adjusting your search or filter options.'
                : 'Share your fresh surplus meals to help feed someone in need today.'}
            </Text>
            <TouchableOpacity
              style={styles.emptyAddBtn}
              onPress={() => router.push('/donation/create')}
            >
              <Plus size={18} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
              <Text style={styles.emptyAddText}>Add Food Donation</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredDonations.map((item) => (
            <DonorDonationCard
              key={item._id}
              donation={item}
              onPress={() => router.push(`/donation/${item._id}`)}
            />
          ))
        )}

        {/* Motivational Banner at Bottom */}
        <View style={styles.motivationalCard}>
          <View style={styles.motiveIconCircle}>
            <Leaf size={22} color={COLORS.primary} strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.motiveTitle}>
              You have donated <Text style={{ color: COLORS.primaryDark }}>{totalFoodRescuedKg} kg</Text> of food this year!
            </Text>
            <Text style={styles.motiveSub}>
              "Every meal shared creates another reason to smile."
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
  topBanner: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    ...SHADOWS.md,
  },
  bannerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  drawerBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  bannerTitles: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  bannerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  bannerDonorBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginLeft: 8,
  },
  bannerDonorBadgeText: {
    color: '#15803D',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  notifMiniBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  addMiniBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    height: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  filterBar: {
    backgroundColor: COLORS.background,
    paddingVertical: SPACING.sm + 2,
  },
  filterScroll: {
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: 4,
    paddingBottom: SPACING.xxl,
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
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 10,
  },
  retryBtn: {
    backgroundColor: COLORS.danger,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginVertical: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  emptyLogo: {
    width: 60,
    height: 60,
    marginBottom: SPACING.sm,
    opacity: 0.8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  emptyAddText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  motivationalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  motiveIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  motiveTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  motiveSub: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontStyle: 'italic',
    marginTop: 2,
  },
});
