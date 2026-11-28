import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ClipboardList,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  Truck,
  PackageCheck,
  AlertCircle,
  Utensils,
  QrCode,
  Navigation,
  ShieldCheck,
} from 'lucide-react-native';
import { requestService } from '../services/requestService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import NgoHeader from './NgoHeader';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'REJECTED', label: 'Rejected' },
];

const TIMELINE_STEPS = [
  'Request Submitted',
  'Approved',
  'Pickup Assigned',
  'Collected',
  'Distributed',
];

const getStepIndex = (status) => {
  switch (status) {
    case 'PENDING':
      return 0;
    case 'ACCEPTED':
      return 1;
    case 'ASSIGNED':
      return 2;
    case 'PICKED_UP':
      return 3;
    case 'DELIVERED':
      return 4;
    default:
      return 0;
  }
};

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=800&auto=format&fit=crop&q=80';

export default function NgoRequestsView() {
  const router = useRouter();

  const [requests, setRequests] = useState([]);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchRequests = useCallback(async () => {
    try {
      setError(null);
      const res = await requestService.getMyRequests();
      setRequests(res?.requests || []);
    } catch (err) {
      setError(err.message || 'Unable to load your food requests.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchRequests();
  };

  const handleCancel = (requestId) => {
    Alert.alert(
      'Cancel Request',
      'Are you sure you want to cancel this food collection request?',
      [
        { text: 'Keep Request', style: 'cancel' },
        {
          text: 'Cancel Request',
          style: 'destructive',
          onPress: async () => {
            try {
              await requestService.cancelRequest(requestId);
              fetchRequests();
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not cancel request');
            }
          },
        },
      ]
    );
  };

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (activeFilter === 'ALL') return true;
      if (activeFilter === 'PENDING') return req.status === 'PENDING';
      if (activeFilter === 'APPROVED') return req.status === 'ACCEPTED';
      if (activeFilter === 'IN_PROGRESS')
        return ['ASSIGNED', 'PICKED_UP'].includes(req.status);
      if (activeFilter === 'COMPLETED') return req.status === 'DELIVERED';
      if (activeFilter === 'REJECTED')
        return ['REJECTED', 'CANCELLED'].includes(req.status);
      return true;
    });
  }, [requests, activeFilter]);

  return (
    <View style={styles.container}>
      <NgoHeader
        variant="page"
        title="My Food Requests"
        subtitle="Track your journey from requesting food to serving communities."
      />

      {/* Filter Bar */}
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
            <Text style={styles.loadingText}>Loading your food requests...</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEE2E2' }]}>
              <AlertCircle size={32} color={COLORS.danger} />
            </View>
            <Text style={styles.emptyTitle}>Unable to load requests</Text>
            <Text style={styles.emptySub}>{error}</Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => {
                setLoading(true);
                fetchRequests();
              }}
            >
              <Text style={styles.actionBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredRequests.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <ClipboardList size={32} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No food requests found</Text>
            <Text style={styles.emptySub}>
              Explore available surplus food and submit a collection request to nourish your community.
            </Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => router.push('/(tabs)/donations')}
            >
              <Text style={styles.actionBtnText}>Explore Available Food</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRequests.map((req) => {
            const donation = req.donation || {};
            const donorName =
              donation.donor?.organizationName || donation.donor?.name || 'Local Donor';
            const statusInfo = COLORS.status[req.status] || {
              bg: '#F1F5F9',
              text: COLORS.textSecondary,
              label: req.status,
            };
            const foodImage =
              donation.images && donation.images.length > 0 && donation.images[0]
                ? donation.images[0]
                : DEFAULT_FOOD_IMG;
            const isRejectedOrCancelled = ['REJECTED', 'CANCELLED'].includes(req.status);
            const activeStep = getStepIndex(req.status);

            return (
              <View key={req._id} style={styles.card}>
                {/* Food Header */}
                <View style={styles.cardTop}>
                  <Image source={{ uri: foodImage }} style={styles.foodThumb} resizeMode="cover" />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.titleStatusRow}>
                      <Text style={styles.foodTitle} numberOfLines={1}>
                        {donation.title || 'Food Donation'}
                      </Text>
                      <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
                        <Text style={[styles.statusText, { color: statusInfo.text }]}>
                          {statusInfo.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.donorName} numberOfLines={1}>
                      Donor: {donorName}
                    </Text>
                    <Text style={styles.metaText}>
                      Qty: {req.requestedQuantity} {donation.unit || 'servings'} •{' '}
                      {new Date(req.createdAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Pickup Details */}
                <View style={styles.pickupBox}>
                  <MapPin size={14} color={COLORS.primary} style={{ marginRight: 6 }} />
                  <Text style={styles.pickupText} numberOfLines={1}>
                    {req.deliveryAddress || donation.pickupAddress || 'Pickup details in donation'}
                  </Text>
                </View>

                {/* Progress Timeline for Active / Completed Requests */}
                {!isRejectedOrCancelled && (
                  <View style={styles.timelineBox}>
                    <View style={styles.timelineDotsRow}>
                      {TIMELINE_STEPS.map((step, idx) => {
                        const reached = idx <= activeStep;
                        return (
                          <React.Fragment key={step}>
                            <View
                              style={[
                                styles.timelineDot,
                                reached && styles.timelineDotActive,
                              ]}
                            >
                              {reached && <CheckCircle2 size={11} color="#FFFFFF" />}
                            </View>
                            {idx < TIMELINE_STEPS.length - 1 && (
                              <View
                                style={[
                                  styles.timelineLine,
                                  idx < activeStep && styles.timelineLineActive,
                                ]}
                              />
                            )}
                          </React.Fragment>
                        );
                      })}
                    </View>
                    <View style={styles.timelineLabelsRow}>
                      {TIMELINE_STEPS.map((step, idx) => (
                        <Text
                          key={step}
                          style={[
                            styles.timelineLabel,
                            idx <= activeStep && styles.timelineLabelActive,
                          ]}
                          numberOfLines={2}
                        >
                          {step}
                        </Text>
                      ))}
                    </View>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.actionsRow}>
                  {req.status === 'PENDING' && (
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => handleCancel(req._id)}
                    >
                      <XCircle size={14} color={COLORS.danger} style={{ marginRight: 4 }} />
                      <Text style={styles.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                  )}

                  {req.task?._id &&
                    ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR', 'PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(
                      req.task?.status
                    ) && (
                      <TouchableOpacity
                        style={[styles.viewBtn, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1, flexDirection: 'row', alignItems: 'center' }]}
                        onPress={() =>
                          router.push({ pathname: '/route-tracking', params: { taskId: req.task._id } })
                        }
                      >
                        <Navigation size={13} color="#2563EB" style={{ marginRight: 4 }} />
                        <Text style={[styles.viewBtnText, { color: '#2563EB' }]}>Track Live</Text>
                      </TouchableOpacity>
                    )}

                  {req.task?._id &&
                    ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(req.task?.status) && (
                      <>
                        <TouchableOpacity
                          style={[styles.viewBtn, { backgroundColor: '#F0FDF4', borderColor: COLORS.primary, borderWidth: 1, flexDirection: 'row', alignItems: 'center' }]}
                          onPress={() =>
                            router.push({
                              pathname: '/qr-scanner',
                              params: { mode: 'VOLUNTEER_ID' },
                            })
                          }
                        >
                          <ShieldCheck size={13} color={COLORS.primary} style={{ marginRight: 4 }} />
                          <Text style={[styles.viewBtnText, { color: COLORS.primary, fontWeight: '700' }]}>Verify ID</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.viewBtn, { backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center' }]}
                          onPress={() =>
                            router.push({
                              pathname: '/qr-scanner',
                              params: { mode: 'DELIVERY', taskId: req.task._id },
                            })
                          }
                        >
                          <QrCode size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                          <Text style={[styles.viewBtnText, { color: '#FFFFFF' }]}>Scan Delivery Pass</Text>
                        </TouchableOpacity>
                      </>
                    )}

                  <TouchableOpacity
                    style={styles.viewBtn}
                    onPress={() => {
                      if (donation._id) router.push(`/donation/${donation._id}`);
                    }}
                  >
                    <Text style={styles.viewBtnText}>View Details</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  foodThumb: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  titleStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  foodTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  donorName: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 3,
    fontWeight: '600',
  },
  pickupBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 10,
  },
  pickupText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  timelineBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  timelineDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  timelineDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineDotActive: {
    backgroundColor: COLORS.primary,
  },
  timelineLine: {
    flex: 1,
    height: 2.5,
    backgroundColor: '#E2E8F0',
  },
  timelineLineActive: {
    backgroundColor: COLORS.primary,
  },
  timelineLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  timelineLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 9.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  timelineLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  cancelText: {
    color: COLORS.danger,
    fontSize: 12.5,
    fontWeight: '700',
  },
  viewBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  viewBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
