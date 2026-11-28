import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ClipboardList,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  Truck,
  QrCode,
  Map,
  FileText,
  Heart,
  ChevronRight,
  AlertCircle,
  Building,
  Sparkles,
  X,
} from 'lucide-react-native';
import { volunteerService } from '../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import VolunteerHeader from './VolunteerHeader';

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'COMPLETED', label: 'Completed' },
];

export default function VolunteerMyTasksView() {
  const router = useRouter();

  const [tasks, setTasks] = useState([]);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Delivery receipt modal
  const [receiptTask, setReceiptTask] = useState(null);

  const fetchTasks = useCallback(async () => {
    try {
      setError(null);
      const res = await volunteerService.getMyTasks();
      setTasks(res?.tasks || []);
    } catch (err) {
      setError(err.message || 'Unable to load your missions.');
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

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'PENDING') {
        return ['ASSIGNED', 'ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(t.status);
      }
      if (activeFilter === 'IN_PROGRESS') {
        return ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(t.status);
      }
      if (activeFilter === 'COMPLETED') return t.status === 'DELIVERED';
      return true;
    });
  }, [tasks, activeFilter]);

  return (
    <View style={styles.container}>
      <VolunteerHeader
        variant="page"
        title="My Tasks"
        subtitle="Track your assigned tasks."
      />

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTERS.map((f) => {
            const active = activeFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(f.id)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading assigned missions...</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEE2E2' }]}>
              <AlertCircle size={32} color={COLORS.danger} />
            </View>
            <Text style={styles.emptyTitle}>Unable to load missions</Text>
            <Text style={styles.emptySub}>{error}</Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                setLoading(true);
                fetchTasks();
              }}
            >
              <Text style={styles.actionBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <ClipboardList size={32} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No missions found</Text>
            <Text style={styles.emptySub}>
              "Your next journey of kindness is waiting." Discover surplus food and accept a mission to help people in need.
            </Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => router.push('/(tabs)/donations')}
            >
              <Text style={styles.actionBtnText}>Explore Available Missions</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredTasks.map((t) => {
            const donation = t.donation || {};
            const donorName = donation.donor?.organizationName || donation.donor?.name || 'Local Donor';
            const ngoName = t.recipientContact?.name || t.request?.recipient?.organizationName || 'Community Shelter NGO';
            const isPrePickup = ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(t.status);
            const isPickedUp = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(t.status);
            const isDelivered = t.status === 'DELIVERED';
            const isCancelled = t.status === 'CANCELLED';

            const statusLabel =
              t.status === 'ACCEPTED'
                ? 'ACCEPTED'
                : t.status === 'EN_ROUTE_TO_DONOR'
                ? 'EN ROUTE'
                : t.status === 'ARRIVED_AT_DONOR'
                ? 'AT PICKUP'
                : isPickedUp
                ? 'IN TRANSIT'
                : isDelivered
                ? 'DELIVERED'
                : isCancelled
                ? 'CANCELLED'
                : t.status;

            const statusBg =
              isPrePickup
                ? '#FEF3C7'
                : isPickedUp
                ? '#DBEAFE'
                : isDelivered
                ? '#DCFCE7'
                : '#F1F5F9';

            const statusColor =
              isPrePickup
                ? '#D97706'
                : isPickedUp
                ? '#2563EB'
                : isDelivered
                ? COLORS.primaryDark
                : COLORS.textSecondary;

            return (
              <View key={t._id} style={styles.taskCard}>
                <View style={styles.taskTopRow}>
                  <Image
                    source={{
                      uri: donation.images?.[0] || DEFAULT_FOOD_IMG,
                    }}
                    style={styles.foodThumb}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.taskFoodTitle} numberOfLines={1}>
                        {donation.title || 'Food Rescue Batch'}
                      </Text>
                      <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                        <Text style={[styles.statusText, { color: statusColor }]}>
                          {statusLabel}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.partySub} numberOfLines={1}>
                      From: <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{donorName}</Text>
                    </Text>
                    <Text style={styles.partySub} numberOfLines={1}>
                      To: <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{ngoName}</Text>
                    </Text>

                    <Text style={styles.qtyText}>
                      {donation.quantity} {donation.unit || 'servings'} • Serves ~{donation.peopleServed || 12} people
                    </Text>
                  </View>
                </View>

                {/* Progress Visual Tracker */}
                <View style={styles.trackerRow}>
                  <View style={styles.trackStep}>
                    <View style={[styles.trackDot, styles.trackDotActive]}>
                      <CheckCircle2 size={11} color="#FFFFFF" />
                    </View>
                    <Text style={[styles.trackLabel, styles.trackLabelActive]}>Accepted</Text>
                  </View>

                  <View
                    style={[
                      styles.trackLine,
                      (isPickedUp || isDelivered) && styles.trackLineActive,
                    ]}
                  />

                  <View style={styles.trackStep}>
                    <View
                      style={[
                        styles.trackDot,
                        (isPickedUp || isDelivered) && styles.trackDotActive,
                      ]}
                    >
                      {(isPickedUp || isDelivered) && <CheckCircle2 size={11} color="#FFFFFF" />}
                    </View>
                    <Text
                      style={[
                        styles.trackLabel,
                        (isPickedUp || isDelivered) && styles.trackLabelActive,
                      ]}
                    >
                      Collected
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.trackLine,
                      isDelivered && styles.trackLineActive,
                    ]}
                  />

                  <View style={styles.trackStep}>
                    <View style={[styles.trackDot, isDelivered && styles.trackDotActive]}>
                      {isDelivered && <CheckCircle2 size={11} color="#FFFFFF" />}
                    </View>
                    <Text style={[styles.trackLabel, isDelivered && styles.trackLabelActive]}>
                      Delivered
                    </Text>
                  </View>
                </View>

                {/* Addresses Block */}
                <View style={styles.locBlock}>
                  <View style={styles.locItem}>
                    <MapPin size={13} color={COLORS.primary} style={{ marginRight: 6 }} />
                    <Text style={styles.locText} numberOfLines={1}>
                      Pickup: {t.pickupAddress}
                    </Text>
                  </View>
                  <View style={styles.locItem}>
                    <MapPin size={13} color="#2563EB" style={{ marginRight: 6 }} />
                    <Text style={styles.locText} numberOfLines={1}>
                      Destination: {t.deliveryAddress}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons mapped cleanly to status */}
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.detailsBtn}
                    onPress={() => router.push(`/task/${t._id}`)}
                  >
                    <Text style={styles.detailsBtnText}>Details</Text>
                  </TouchableOpacity>

                  {isPrePickup && (
                    <>
                      <TouchableOpacity
                        style={styles.routeBtn}
                        onPress={() => router.push({ pathname: '/route-tracking', params: { taskId: t._id } })}
                      >
                        <Map size={14} color={COLORS.primaryDark} style={{ marginRight: 4 }} />
                        <Text style={styles.routeBtnText}>Route</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.qrBtn}
                        onPress={() =>
                          router.push({
                            pathname: '/qr-scanner',
                            params: { mode: 'PICKUP', taskId: t._id },
                          })
                        }
                      >
                        <QrCode size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
                        <Text style={styles.qrBtnText}>Scan Pickup QR</Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {isPickedUp && (
                    <>
                      <TouchableOpacity
                        style={styles.routeBtn}
                        onPress={() => router.push({ pathname: '/route-tracking', params: { taskId: t._id } })}
                      >
                        <Map size={14} color={COLORS.primaryDark} style={{ marginRight: 4 }} />
                        <Text style={styles.routeBtnText}>Track</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.qrBtn}
                        onPress={() =>
                          router.push({ pathname: '/delivery-pass', params: { taskId: t._id } })
                        }
                      >
                        <QrCode size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
                        <Text style={styles.qrBtnText}>Delivery Pass</Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {isDelivered && (
                    <TouchableOpacity
                      style={styles.receiptBtn}
                      onPress={() => setReceiptTask(t)}
                    >
                      <FileText size={14} color={COLORS.primaryDark} style={{ marginRight: 5 }} />
                      <Text style={styles.receiptBtnText}>View Receipt</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Delivery Receipt Modal */}
      <Modal visible={Boolean(receiptTask)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.receiptSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.receiptTitleRow}>
                <CheckCircle2 size={20} color={COLORS.primary} style={{ marginRight: 6 }} />
                <Text style={styles.receiptModalHeading}>Delivery Certificate</Text>
              </View>
              <TouchableOpacity onPress={() => setReceiptTask(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {receiptTask && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.receiptHero}>
                  <Sparkles size={24} color={COLORS.primary} style={{ marginBottom: 6 }} />
                  <Text style={styles.receiptHeroTitle}>Food Safely Nourished</Text>
                  <Text style={styles.receiptHeroSub}>
                    "Every plate served is a story of kindness."
                  </Text>
                </View>

                <View style={styles.receiptCard}>
                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Mission ID</Text>
                    <Text style={styles.receiptVal}>{receiptTask._id?.slice(-8)?.toUpperCase()}</Text>
                  </View>

                  <View style={styles.receiptDivider} />

                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Food Item</Text>
                    <Text style={styles.receiptVal}>{receiptTask.donation?.title}</Text>
                  </View>

                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Quantity</Text>
                    <Text style={styles.receiptVal}>
                      {receiptTask.donation?.quantity} {receiptTask.donation?.unit}
                    </Text>
                  </View>

                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>People Fed</Text>
                    <Text style={[styles.receiptVal, { color: COLORS.primary, fontWeight: '800' }]}>
                      ~{receiptTask.donation?.peopleServed} individuals
                    </Text>
                  </View>

                  <View style={styles.receiptDivider} />

                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Donor</Text>
                    <Text style={styles.receiptVal}>
                      {receiptTask.donation?.donor?.organizationName || receiptTask.donation?.donor?.name || 'Local Donor'}
                    </Text>
                  </View>

                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Recipient NGO</Text>
                    <Text style={styles.receiptVal}>
                      {receiptTask.recipientContact?.name || receiptTask.request?.recipient?.organizationName || 'Community Shelter'}
                    </Text>
                  </View>

                  <View style={styles.receiptRow}>
                    <Text style={styles.receiptLabel}>Delivered At</Text>
                    <Text style={styles.receiptVal}>
                      {new Date(receiptTask.deliveredTime || receiptTask.updatedAt).toLocaleString()}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.closeReceiptBtn}
                  onPress={() => setReceiptTask(null)}
                >
                  <Text style={styles.closeReceiptText}>Close Certificate</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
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
  filterBar: {
    paddingVertical: SPACING.sm,
  },
  filterScroll: {
    paddingHorizontal: SPACING.md,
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
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xxl * 2,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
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
  actionBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  taskTopRow: {
    flexDirection: 'row',
  },
  foodThumb: {
    width: 70,
    height: 70,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  taskFoodTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    marginLeft: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  partySub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  qtyText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: 4,
  },
  trackerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    marginTop: 12,
    marginBottom: 4,
  },
  trackStep: {
    alignItems: 'center',
  },
  trackDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackDotActive: {
    backgroundColor: COLORS.primary,
  },
  trackLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginBottom: 12,
  },
  trackLineActive: {
    backgroundColor: COLORS.primary,
  },
  trackLabel: {
    fontSize: 9.5,
    color: COLORS.textMuted,
    marginTop: 3,
    fontWeight: '600',
  },
  trackLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  locBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
    gap: 4,
  },
  locItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
  },
  detailsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsBtnText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  routeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  routeBtnText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  qrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  qrBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  receiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  receiptBtnText: {
    color: COLORS.primaryDark,
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'flex-end',
  },
  receiptSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  receiptTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  receiptModalHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  receiptHero: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  receiptHeroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  receiptHeroSub: {
    fontSize: 12.5,
    fontStyle: 'italic',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  receiptCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginVertical: 10,
    gap: 8,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptLabel: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  receiptVal: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: '700',
    maxWidth: '65%',
    textAlign: 'right',
  },
  receiptDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
  },
  closeReceiptBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    marginTop: 10,
  },
  closeReceiptText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
