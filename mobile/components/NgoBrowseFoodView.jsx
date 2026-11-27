import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Search,
  MapPin,
  Clock,
  Users,
  Utensils,
  Leaf,
  AlertCircle,
  Sparkles,
  X,
} from 'lucide-react-native';
import { donationService } from '../services/donationService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import NgoHeader from './NgoHeader';

const CATEGORIES = [
  { id: '', label: 'All' },
  { id: 'cooked_meals', label: 'Cooked Meals' },
  { id: 'raw_ingredients', label: 'Raw Staples' },
  { id: 'packaged_food', label: 'Packaged Food' },
  { id: 'fruits_vegetables', label: 'Fruits & Vegetables' },
  { id: 'bakery_items', label: 'Bakery' },
];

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

const formatExpiryCountdown = (expiryDate) => {
  if (!expiryDate) return 'Flexible pickup';
  const diffMs = new Date(expiryDate) - new Date();
  if (diffMs <= 0) return 'Expiring soon';
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `Expires in ${mins}m`;
  }
  if (diffHours < 24) return `Expires in ${diffHours}h`;
  return `Expires in ${Math.floor(diffHours / 24)}d`;
};

export default function NgoBrowseFoodView() {
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [isVegOnly, setIsVegOnly] = useState(false);
  const [isNearbyOnly, setIsNearbyOnly] = useState(false);
  const [isExpiringSoon, setIsExpiringSoon] = useState(false);

  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchDonations = useCallback(async () => {
    try {
      setError(null);
      const params = { status: 'AVAILABLE' };
      if (selectedCategory) params.category = selectedCategory;
      if (isVegOnly) params.isVegetarian = true;
      const res = await donationService.getDonations(params);
      setDonations(res?.donations || []);
    } catch (err) {
      setError(err.message || 'Unable to load available food.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, isVegOnly]);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDonations();
  };

  const filteredDonations = useMemo(() => {
    return donations.filter((d) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const titleMatch = (d.title || '').toLowerCase().includes(q);
        const locMatch = (d.pickupAddress || '').toLowerCase().includes(q);
        const donorMatch = (d.donor?.organizationName || d.donor?.name || '')
          .toLowerCase()
          .includes(q);
        if (!titleMatch && !locMatch && !donorMatch) return false;
      }
      if (isNearbyOnly && d.distanceKm !== undefined && d.distanceKm > 5) {
        return false;
      }
      if (isExpiringSoon && d.expiryTime) {
        const diffHours = (new Date(d.expiryTime) - new Date()) / (1000 * 60 * 60);
        if (diffHours > 6 || diffHours < 0) return false;
      }
      return true;
    });
  }, [donations, search, isNearbyOnly, isExpiringSoon]);

  return (
    <View style={styles.container}>
      <NgoHeader
        variant="page"
        title="Available Food"
        subtitle="Find fresh food waiting to make a difference."
      />

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <Search size={18} color={COLORS.textSecondary} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by food name or location..."
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={17} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id || 'all'}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setSelectedCategory(cat.id)}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Additional Quick Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickFilterRow}
        >
          <TouchableOpacity
            style={[styles.quickChip, isVegOnly && styles.quickChipActive]}
            onPress={() => setIsVegOnly(!isVegOnly)}
          >
            <Leaf size={13} color={isVegOnly ? '#FFFFFF' : COLORS.primary} style={{ marginRight: 5 }} />
            <Text style={[styles.quickText, isVegOnly && styles.quickTextActive]}>
              Pure Veg Only
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickChip, isNearbyOnly && styles.quickChipActive]}
            onPress={() => setIsNearbyOnly(!isNearbyOnly)}
          >
            <MapPin size={13} color={isNearbyOnly ? '#FFFFFF' : COLORS.primary} style={{ marginRight: 5 }} />
            <Text style={[styles.quickText, isNearbyOnly && styles.quickTextActive]}>
              Nearby Donations
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickChip, isExpiringSoon && styles.quickChipActive]}
            onPress={() => setIsExpiringSoon(!isExpiringSoon)}
          >
            <Clock size={13} color={isExpiringSoon ? '#FFFFFF' : '#D97706'} style={{ marginRight: 5 }} />
            <Text style={[styles.quickText, isExpiringSoon && styles.quickTextActive]}>
              Expiring Soon
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Finding fresh surplus food near you...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <AlertCircle size={34} color={COLORS.danger} style={{ marginBottom: 8 }} />
          <Text style={styles.emptyTitle}>Unable to load food listings</Text>
          <Text style={styles.emptySub}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => {
              setLoading(true);
              fetchDonations();
            }}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredDonations}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Utensils size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No matching food available</Text>
              <Text style={styles.emptySub}>
                Try clearing some filters or pull down to refresh for newly posted donations.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const donorName =
              item.donor?.organizationName || item.donor?.name || 'Local Donor';
            const remaining = (item.quantity || 0) - (item.claimedQuantity || 0);
            const expiryLabel = formatExpiryCountdown(item.expiryTime);
            const distanceText = item.distanceKm ? `${item.distanceKm} km away` : 'Nearby';

            return (
              <View style={styles.card}>
                <TouchableOpacity
                  activeOpacity={0.92}
                  onPress={() => router.push(`/donation/${item._id}`)}
                >
                  <View style={styles.imageContainer}>
                    <Image
                      source={{ uri: getFoodImage(item) }}
                      style={styles.cardImage}
                      resizeMode="cover"
                    />
                    <View style={styles.imageTopRow}>
                      <View style={styles.categoryBadge}>
                        <Text style={styles.categoryBadgeText}>
                          {(item.category || 'COOKED MEALS').replace(/_/g, ' ').toUpperCase()}
                        </Text>
                      </View>

                      <View style={styles.availBadge}>
                        <Sparkles size={11} color="#FFFFFF" style={{ marginRight: 4 }} />
                        <Text style={styles.availBadgeText}>AVAILABLE</Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.vegIndicator,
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

                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.donorText} numberOfLines={1}>
                      From {donorName}
                    </Text>

                    <View style={styles.infoGrid}>
                      <View style={styles.infoPill}>
                        <Utensils size={13} color={COLORS.primary} style={{ marginRight: 5 }} />
                        <Text style={styles.infoPillText}>
                          {remaining > 0 ? remaining : item.quantity} {item.unit || 'servings'}
                        </Text>
                      </View>

                      <View style={styles.infoPill}>
                        <Users size={13} color={COLORS.primary} style={{ marginRight: 5 }} />
                        <Text style={styles.infoPillText}>
                          ~{item.peopleServed || 15} servings
                        </Text>
                      </View>

                      <View style={[styles.infoPill, { backgroundColor: '#FEF3C7' }]}>
                        <Clock size={13} color="#D97706" style={{ marginRight: 5 }} />
                        <Text style={[styles.infoPillText, { color: '#B45309' }]}>
                          {expiryLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.locationRow}>
                      <MapPin size={14} color={COLORS.textSecondary} style={{ marginRight: 5 }} />
                      <Text style={styles.locationText} numberOfLines={1}>
                        {item.pickupAddress || 'Pickup address available'} • {distanceText}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.detailsBtn}
                    onPress={() => router.push(`/donation/${item._id}`)}
                  >
                    <Text style={styles.detailsBtnText}>View Details</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.requestBtn}
                    onPress={() => router.push(`/donation/${item._id}`)}
                  >
                    <Text style={styles.requestBtnText}>Request Collection</Text>
                  </TouchableOpacity>
                </View>
              </View>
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
  searchSection: {
    backgroundColor: COLORS.background,
    paddingTop: SPACING.sm,
    paddingBottom: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: SPACING.md,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  filterRow: {
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  catChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  catText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  catTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  quickFilterRow: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    gap: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: '#DCFCE7',
  },
  quickChipActive: {
    backgroundColor: COLORS.primary,
  },
  quickText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  quickTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: 4,
    paddingBottom: SPACING.xxl * 2,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13.5,
    color: COLORS.textSecondary,
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.md,
  },
  imageContainer: {
    height: 185,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  imageTopRow: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryBadge: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  availBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(21, 128, 61, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  availBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  vegIndicator: {
    position: 'absolute',
    bottom: 10,
    right: 12,
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  cardBody: {
    padding: SPACING.md,
    paddingBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  donorText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  infoPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  locationText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  cardActions: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: 10,
  },
  detailsBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
  },
  detailsBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  requestBtn: {
    flex: 1.3,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  requestBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
