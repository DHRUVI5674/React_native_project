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
  Modal,
  Alert,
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
  Truck,
  CheckCircle2,
  ShieldCheck,
  Building,
  ArrowRight,
  Compass,
} from 'lucide-react-native';
import { volunteerService } from '../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import VolunteerHeader from './VolunteerHeader';

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80';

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
  return CATEGORY_IMAGES[donation?.category] || DEFAULT_FOOD_IMG;
};

const formatExpiryCountdown = (expiryDate) => {
  if (!expiryDate) return 'Flexible pickup';
  const diffMs = new Date(expiryDate) - new Date();
  if (diffMs <= 0) return 'Urgent pickup';
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) {
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `Expires in ${mins}m`;
  }
  if (diffHours < 24) return `Expires in ${diffHours}h`;
  return `Expires in ${Math.floor(diffHours / 24)}d`;
};

export default function VolunteerExploreView() {
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('ALL');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Accept confirmation & success modal states
  const [confirmTask, setConfirmTask] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [acceptedTaskResult, setAcceptedTaskResult] = useState(null);

  const fetchTasks = useCallback(async () => {
    try {
      setError(null);
      const res = await volunteerService.getAvailableTasks();
      setTasks(res?.tasks || []);
    } catch (err) {
      setError(err.message || 'Unable to load open delivery tasks.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTasks();
  };

  const handleConfirmAccept = async () => {
    if (!confirmTask) return;
    try {
      setActionLoading(true);
      const res = await volunteerService.acceptTask(confirmTask._id);
      const accepted = res?.task || confirmTask;
      const acceptedId = confirmTask._id;
      setConfirmTask(null);
      setAcceptedTaskResult(accepted);
      setTasks((prev) => prev.filter((t) => t._id !== acceptedId));
      fetchTasks();
    } catch (err) {
      const status = err.statusCode || err.response?.status;
      if (status === 409) {
        Alert.alert(
          'Mission No Longer Available',
          'Another volunteer has just claimed this mission. Refreshing available tasks...',
          [{ text: 'OK', onPress: () => fetchTasks() }]
        );
      } else {
        Alert.alert('Cannot Claim Mission', err.message || 'An error occurred while claiming this mission.');
      }
      setConfirmTask(null);
      fetchTasks();
    } finally {
      setActionLoading(false);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const donation = t.donation || {};
      const q = search.trim().toLowerCase();
      if (q) {
        const titleMatch = (donation.title || '').toLowerCase().includes(q);
        const donorMatch = (donation.donor?.organizationName || donation.donor?.name || '')
          .toLowerCase()
          .includes(q);
        const pickupMatch = (t.pickupAddress || '').toLowerCase().includes(q);
        const deliveryMatch = (t.deliveryAddress || '').toLowerCase().includes(q);
        if (!titleMatch && !donorMatch && !pickupMatch && !deliveryMatch) return false;
      }

      if (selectedFilter === 'URGENT') {
        if (!donation.expiryTime) return false;
        const diffHours = (new Date(donation.expiryTime) - new Date()) / (1000 * 60 * 60);
        if (diffHours > 4 || diffHours < 0) return false;
      }
      if (selectedFilter === 'FOOD_PICKUP' && t.type && t.type !== 'PICKUP') return false;
      return true;
    });
  }, [tasks, search, selectedFilter]);

  return (
    <View style={styles.container}>
      <VolunteerHeader
        variant="page"
        title="Available Tasks"
        subtitle="Find food rescue missions near you"
      />

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <Search size={18} color={COLORS.textSecondary} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by food, donor or location..."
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

        {/* Quick Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {[
            { id: 'ALL', label: 'All' },
            { id: 'NEARBY', label: 'Nearby' },
            { id: 'URGENT', label: 'Urgent' },
            { id: 'FOOD_PICKUP', label: 'Food Pickup' },
          ].map((f) => {
            const active = selectedFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedFilter(f.id)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Searching available food rescue missions...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <AlertCircle size={34} color={COLORS.danger} style={{ marginBottom: 8 }} />
          <Text style={styles.emptyTitle}>Unable to load missions</Text>
          <Text style={styles.emptySub}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => {
              setLoading(true);
              fetchTasks();
            }}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredTasks}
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
                <Compass size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No missions nearby right now</Text>
              <Text style={styles.emptySub}>
                Stay ready — donors list surplus fresh batches throughout the day. Your next journey of kindness is waiting!
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const donation = item.donation || {};
            const donorName = donation.donor?.organizationName || donation.donor?.name || 'Local Donor';
            const ngoName = item.recipientContact?.name || item.request?.recipient?.organizationName || 'Local Shelter NGO';
            const expiryLabel = formatExpiryCountdown(donation.expiryTime);
            const isUrgent = expiryLabel.includes('m') || expiryLabel.includes('Urgent');

            return (
              <View style={styles.missionCard}>
                <View style={styles.imageContainer}>
                  <Image
                    source={{ uri: getFoodImage(donation) }}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                  <View style={styles.imageTopRow}>
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>
                        {(donation.category || 'COOKED MEALS').replace(/_/g, ' ').toUpperCase()}
                      </Text>
                    </View>

                    {isUrgent && (
                      <View style={styles.urgentBadge}>
                        <Clock size={11} color="#FFFFFF" style={{ marginRight: 4 }} />
                        <Text style={styles.urgentBadgeText}>URGENT</Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={[
                      styles.vegIndicator,
                      { borderColor: donation.isVegetarian ? '#16A34A' : '#DC2626' },
                    ]}
                  >
                    <View
                      style={[
                        styles.vegDot,
                        { backgroundColor: donation.isVegetarian ? '#16A34A' : '#DC2626' },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <Text style={styles.foodTitle} numberOfLines={1}>
                    {donation.title || 'Surplus Food Batch'}
                  </Text>
                  <Text style={styles.donorSub} numberOfLines={1}>
                    From: <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{donorName}</Text>
                  </Text>
                  <Text style={styles.ngoSub} numberOfLines={1}>
                    To: <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{ngoName}</Text>
                  </Text>

                  <View style={styles.metaRow}>
                    <View style={styles.metaPill}>
                      <Utensils size={12} color={COLORS.primary} style={{ marginRight: 4 }} />
                      <Text style={styles.metaPillText}>
                        {donation.quantity} {donation.unit || 'servings'}
                      </Text>
                    </View>

                    <View style={styles.metaPill}>
                      <Users size={12} color={COLORS.primary} style={{ marginRight: 4 }} />
                      <Text style={styles.metaPillText}>
                        ~{donation.peopleServed || 12} servings
                      </Text>
                    </View>

                    <View style={[styles.metaPill, isUrgent && { backgroundColor: '#FEE2E2' }]}>
                      <Clock size={12} color={isUrgent ? '#DC2626' : '#D97706'} style={{ marginRight: 4 }} />
                      <Text style={[styles.metaPillText, isUrgent && { color: '#DC2626' }]}>
                        {expiryLabel}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.locationBlock}>
                    <View style={styles.locItem}>
                      <MapPin size={13} color={COLORS.primary} style={{ marginRight: 6 }} />
                      <Text style={styles.locItemText} numberOfLines={1}>
                        Pickup: {item.pickupAddress}
                      </Text>
                    </View>
                    <View style={styles.locItem}>
                      <MapPin size={13} color="#2563EB" style={{ marginRight: 6 }} />
                      <Text style={styles.locItemText} numberOfLines={1}>
                        Deliver: {item.deliveryAddress}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.detailsBtn}
                    onPress={() => router.push(`/task/${item._id}`)}
                  >
                    <Text style={styles.detailsBtnText}>View Details</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.acceptBtn}
                    onPress={() => setConfirmTask(item)}
                  >
                    <Truck size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.acceptBtnText}>Accept Mission</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Confirmation Modal */}
      <Modal visible={Boolean(confirmTask)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeading}>Accept Food Rescue Mission?</Text>
              <TouchableOpacity onPress={() => setConfirmTask(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {confirmTask && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.confirmSub}>
                  You are committing to safely collect and deliver this surplus meal batch to the designated NGO.
                </Text>

                <View style={styles.confirmCard}>
                  <Text style={styles.confirmFoodTitle}>{confirmTask.donation?.title}</Text>
                  <Text style={styles.confirmFoodQty}>
                    {confirmTask.donation?.quantity} {confirmTask.donation?.unit} (~{confirmTask.donation?.peopleServed} people fed)
                  </Text>

                  <View style={styles.confirmDivider} />

                  <View style={styles.confirmLocRow}>
                    <Building size={15} color={COLORS.primary} style={{ marginRight: 8, marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.confirmLocLabel}>Donor Pickup Location</Text>
                      <Text style={styles.confirmLocVal}>{confirmTask.pickupAddress}</Text>
                    </View>
                  </View>

                  <View style={styles.confirmLocRow}>
                    <Building size={15} color="#2563EB" style={{ marginRight: 8, marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.confirmLocLabel}>NGO Destination</Text>
                      <Text style={styles.confirmLocVal}>{confirmTask.deliveryAddress}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.confirmNoticeBox}>
                  <ShieldCheck size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
                  <Text style={styles.confirmNoticeText}>
                    Upon acceptance, head to the donor pickup address and scan their Pickup QR upon arrival.
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.confirmActionBtn}
                  onPress={handleConfirmAccept}
                  disabled={actionLoading}
                >
                  {actionLoading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.confirmActionText}>Confirm & Claim Mission</Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Success Modal */}
      <Modal visible={Boolean(acceptedTaskResult)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { alignItems: 'center', paddingVertical: 28 }]}>
            <View style={styles.successIconBox}>
              <CheckCircle2 size={44} color={COLORS.primary} strokeWidth={2.4} />
            </View>

            <Text style={styles.successTitle}>Mission Accepted!</Text>
            <Text style={styles.successSub}>
              "Someone's meal is now one step closer."
            </Text>
            <Text style={styles.successDesc}>
              Head to the donor pickup address. Show your generated Pickup Pass QR to the donor upon arrival to verify collection.
            </Text>

            <TouchableOpacity
              style={styles.successPassBtn}
              onPress={() => {
                const taskId = acceptedTaskResult?._id;
                setAcceptedTaskResult(null);
                if (taskId) router.push(`/task/${taskId}`);
              }}
            >
              <Sparkles size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.successPassText}>Open Mission Pass & QR</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.successCloseBtn}
              onPress={() => {
                setAcceptedTaskResult(null);
                router.push('/(tabs)/activity');
              }}
            >
              <Text style={styles.successCloseText}>View in My Tasks</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 8,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  filterChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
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
  missionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.md,
  },
  imageContainer: {
    height: 175,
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
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  urgentBadgeText: {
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
  foodTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  donorSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  ngoSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metaPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  locationBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    gap: 5,
  },
  locItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locItemText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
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
  acceptBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 10,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
    maxHeight: '82%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  confirmSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginBottom: 12,
  },
  confirmCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 12,
  },
  confirmFoodTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  confirmFoodQty: {
    fontSize: 13,
    color: COLORS.primaryDark,
    fontWeight: '700',
    marginTop: 2,
  },
  confirmDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 10,
  },
  confirmLocRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  confirmLocLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '700',
  },
  confirmLocVal: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '600',
    marginTop: 1,
  },
  confirmNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  confirmNoticeText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  confirmActionBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    alignItems: 'center',
  },
  confirmActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  successIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  successSub: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '700',
    marginTop: 3,
  },
  successDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
    marginBottom: 20,
    paddingHorizontal: SPACING.md,
  },
  successPassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: RADIUS.full,
    width: '90%',
  },
  successPassText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  successCloseBtn: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  successCloseText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
});
