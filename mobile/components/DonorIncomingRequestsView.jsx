import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Linking,
  Image,
  Modal,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Building,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Phone,
  User,
  Utensils,
  AlertCircle,
  MessageCircle,
  ChevronRight,
  ShieldCheck,
  Calendar,
  X,
  Inbox,
  Eye,
  Check,
  Package,
  QrCode,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { requestService } from '../services/requestService';
import { volunteerService } from '../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import DonorHeader from './DonorHeader';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'PENDING', label: 'Pending Approval' },
  { id: 'ACCEPTED', label: 'Accepted' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'REJECTED', label: 'Rejected' },
];

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80';

export default function DonorIncomingRequestsView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Detail Modal & Propose Time Modal state
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isProposeModalOpen, setIsProposeModalOpen] = useState(false);
  const [proposeRequestId, setProposeRequestId] = useState(null);
  const [proposedTimeText, setProposedTimeText] = useState('');

  // Pickup QR Modal state
  const [pickupQrModal, setPickupQrModal] = useState({
    visible: false,
    loading: false,
    qrPayload: '',
    passId: '',
    taskId: '',
    foodTitle: '',
    quantity: '',
    unit: '',
    ngoName: '',
    volunteerName: '',
    expiresAt: null,
    timeLeft: '',
    verified: false,
  });

  const handleShowPickupQr = async (req) => {
    const tid = req?.task?._id;
    if (!tid) {
      Alert.alert('Not Ready', 'A delivery task has not been assigned yet.');
      return;
    }
    const q = req.requestedQuantity || req.donation?.quantity || '';
    const u = req.donation?.unit || 'servings';
    const ngo = req.recipient?.organizationName || req.recipient?.name || 'Recipient NGO';
    const vol = req.assignedVolunteer?.name || req.task?.volunteer?.name || 'Assigned Volunteer';

    setPickupQrModal({
      visible: true,
      loading: true,
      qrPayload: '',
      passId: '',
      taskId: tid,
      foodTitle: req.donation?.title || 'Food Donation',
      quantity: q,
      unit: u,
      ngoName: ngo,
      volunteerName: vol,
      expiresAt: null,
      timeLeft: 'Calculating validity...',
      verified: false,
    });
    try {
      const res = await volunteerService.getDonorPickupQr(tid);
      setPickupQrModal((prev) => ({
        ...prev,
        loading: false,
        qrPayload: res?.qrPayload || '',
        passId: res?.passId || '',
        expiresAt: res?.expiresAt || null,
      }));
    } catch (err) {
      setPickupQrModal((prev) => ({ ...prev, visible: false, loading: false }));
      Alert.alert('Pickup QR Error', err.message || 'Could not load Pickup QR.');
    }
  };

  // Live countdown timer for Pickup QR expiry
  useEffect(() => {
    if (!pickupQrModal.visible || !pickupQrModal.expiresAt) return;
    const updateCountdown = () => {
      const diffMs = new Date(pickupQrModal.expiresAt) - new Date();
      if (diffMs <= 0) {
        setPickupQrModal((p) => ({ ...p, timeLeft: 'Expired — Please refresh' }));
        return;
      }
      const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
      const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const diffSecs = Math.floor((diffMs % (1000 * 60)) / 1000);
      setPickupQrModal((p) => ({
        ...p,
        timeLeft: `Expires in ${diffHrs}h ${diffMins}m ${diffSecs}s`,
      }));
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [pickupQrModal.visible, pickupQrModal.expiresAt]);

  useEffect(() => {
    if (!pickupQrModal.visible || !pickupQrModal.taskId || pickupQrModal.verified) return;
    const interval = setInterval(async () => {
      try {
        const res = await volunteerService.getQrStatus(pickupQrModal.taskId);
        if (res?.pickupVerificationStatus === 'VERIFIED') {
          setPickupQrModal((prev) => ({ ...prev, verified: true }));
          fetchRequests();
          clearInterval(interval);
        }
      } catch (_) {}
    }, 5000);
    return () => clearInterval(interval);
  }, [pickupQrModal.visible, pickupQrModal.taskId, pickupQrModal.verified, fetchRequests]);

  const fetchRequests = useCallback(async () => {
    try {
      setError(null);
      const res = await requestService.getIncomingRequests();
      setRequests(res?.requests || []);
    } catch (err) {
      console.warn('Failed to load incoming requests:', err.message);
      setError(err.message || 'Unable to load incoming requests. Please try again.');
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

  const handleAccept = async (requestId) => {
    try {
      setActionLoadingId(requestId);
      await requestService.updateRequestStatus(
        requestId,
        'ACCEPTED',
        'Approved by donor. Food is ready for pickup.'
      );
      Alert.alert('Request Accepted! 🎉', 'The NGO has been notified to coordinate pickup.');
      fetchRequests();
      if (selectedRequest?._id === requestId) setSelectedRequest(null);
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not accept request');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (requestId) => {
    Alert.alert(
      'Reject Request',
      'Are you sure you want to decline this request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject Request',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoadingId(requestId);
              await requestService.updateRequestStatus(
                requestId,
                'REJECTED',
                'Quantity unavailable or expired.'
              );
              fetchRequests();
              if (selectedRequest?._id === requestId) setSelectedRequest(null);
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not reject request');
            } finally {
              setActionLoadingId(null);
            }
          },
        },
      ]
    );
  };

  const submitProposeTime = async () => {
    if (!proposedTimeText.trim()) {
      Alert.alert('Required', 'Please enter a proposed pickup window.');
      return;
    }
    try {
      setActionLoadingId(proposeRequestId);
      await requestService.updateRequestStatus(
        proposeRequestId,
        'ACCEPTED',
        `Proposed pickup time: ${proposedTimeText.trim()}`
      );
      setIsProposeModalOpen(false);
      setProposedTimeText('');
      setProposeRequestId(null);
      Alert.alert('Proposal Sent! 🕒', 'The NGO has been notified of your proposed pickup time.');
      fetchRequests();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to submit proposed time');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCallNGO = (phone) => {
    if (phone) {
      Linking.openURL(`tel:${phone}`);
    } else {
      Alert.alert('Contact NGO', 'NGO contact hotline: +91 98765 43002');
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (activeFilter === 'PENDING') return r.status === 'PENDING';
    if (activeFilter === 'ACCEPTED') return r.status === 'ACCEPTED';
    if (activeFilter === 'IN_PROGRESS') return ['ASSIGNED', 'PICKED_UP'].includes(r.status);
    if (activeFilter === 'COMPLETED') return r.status === 'DELIVERED';
    if (activeFilter === 'REJECTED') return ['REJECTED', 'CANCELLED'].includes(r.status);
    return true;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PENDING':
        return { label: 'Pending Approval', bg: '#FEF3C7', text: '#B45309' };
      case 'ACCEPTED':
        return { label: 'Accepted', bg: '#DCFCE7', text: '#15803D' };
      case 'ASSIGNED':
        return { label: 'Volunteer Assigned', bg: '#EDE9FE', text: '#7C3AED' };
      case 'PICKED_UP':
        return { label: 'In Transit', bg: '#CFFAFE', text: '#0E7490' };
      case 'DELIVERED':
        return { label: 'Completed', bg: '#DCFCE7', text: '#15803D' };
      case 'REJECTED':
      case 'CANCELLED':
        return { label: 'Rejected', bg: '#FEE2E2', text: '#DC2626' };
      default:
        return { label: status, bg: '#F1F5F9', text: '#64748B' };
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'Flexible Pickup';
    try {
      const d = new Date(dateStr);
      return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch (e) {
      return 'Scheduled';
    }
  };

  return (
    <View style={styles.container}>
      {/* Universal Donor Header with DONOR badge and Notification icon */}
      <DonorHeader
        variant="page"
        title="Incoming Food Requests"
        subtitle="Review and respond to food collection requests."
        showBadge={true}
        showNotifications={true}
        showDrawer={true}
      />

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTERS.map((f) => {
            const isSel = activeFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filterChip, isSel && styles.filterChipActive]}
                onPress={() => setActiveFilter(f.id)}
              >
                <Text style={[styles.filterText, isSel && styles.filterTextActive]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Request Cards List */}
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
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading incoming requests...</Text>
          </View>
        ) : error ? (
          /* Error State */
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, { backgroundColor: '#FEE2E2' }]}>
              <AlertCircle size={34} color="#DC2626" strokeWidth={2.2} />
            </View>
            <Text style={styles.emptyTitle}>Unable to load requests</Text>
            <Text style={styles.emptyDesc}>{error}</Text>
            <TouchableOpacity
              style={styles.emptyActionBtn}
              onPress={() => {
                setLoading(true);
                fetchRequests();
              }}
            >
              <Text style={styles.emptyActionBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredRequests.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Inbox size={34} color={COLORS.primary} strokeWidth={2.2} />
            </View>
            <Text style={styles.emptyTitle}>No incoming requests yet</Text>
            <Text style={styles.emptyDesc}>
              When local NGOs request your food donations, their requests will appear here. Your next donation could make someone's day.
            </Text>
            <TouchableOpacity
              style={styles.emptyActionBtn}
              onPress={() => router.push('/donation/create')}
            >
              <Text style={styles.emptyActionBtnText}>+ Post Food Donation</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRequests.map((req) => {
            const donation = req.donation || {};
            const ngo = req.recipient || {};
            const isPending = req.status === 'PENDING';
            const isProcessing = actionLoadingId === req._id;
            const statusBadge = getStatusBadge(req.status);

            const foodImageUri =
              donation.images && donation.images.length > 0 && donation.images[0]
                ? donation.images[0]
                : DEFAULT_FOOD_IMG;

            return (
              <View key={req._id} style={styles.card}>
                {/* Top NGO Header */}
                <View style={styles.ngoRow}>
                  <View style={styles.ngoAvatar}>
                    <Building size={18} color={COLORS.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.ngoName} numberOfLines={1}>
                      {ngo.organizationName || ngo.name || 'Sneha Child Care NGO'}
                    </Text>
                    <View style={styles.verifiedRow}>
                      <ShieldCheck size={12} color="#15803D" style={{ marginRight: 3 }} />
                      <Text style={styles.verifiedText}>Verified NGO</Text>
                    </View>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: statusBadge.text }]}>
                      {statusBadge.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardDivider} />

                {/* Requested Food Information */}
                <View style={styles.foodRow}>
                  <Image source={{ uri: foodImageUri }} style={styles.foodThumb} resizeMode="cover" />
                  <View style={styles.foodInfo}>
                    <Text style={styles.foodTitle} numberOfLines={1}>
                      {donation.title || 'Fresh Surplus Meal'}
                    </Text>
                    <Text style={styles.foodQty}>
                      Requested: <Text style={{ fontWeight: '700', color: COLORS.textPrimary }}>{req.requestedQuantity} {donation.unit || 'servings'}</Text>
                      {req.peopleToFeed ? ` • Feeds ${req.peopleToFeed} people` : ''}
                    </Text>

                    <View style={styles.timeMetaRow}>
                      <Clock size={12} color={COLORS.textSecondary} style={{ marginRight: 4 }} />
                      <Text style={styles.timeMetaText}>
                        Pickup: {formatDateTime(donation.expiryTime)}
                      </Text>
                    </View>

                    <View style={styles.locationMetaRow}>
                      <MapPin size={12} color={COLORS.textSecondary} style={{ marginRight: 4 }} />
                      <Text style={styles.locationMetaText} numberOfLines={1}>
                        {req.deliveryAddress || ngo.address || 'Paldi, Ahmedabad'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.detailsBtn}
                    onPress={() => setSelectedRequest(req)}
                  >
                    <Eye size={14} color={COLORS.textPrimary} style={{ marginRight: 4 }} />
                    <Text style={styles.detailsBtnText}>Details</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.contactBtn}
                    onPress={() => handleCallNGO(ngo.phone)}
                  >
                    <Phone size={14} color="#2563EB" style={{ marginRight: 4 }} />
                    <Text style={styles.contactBtnText}>Contact</Text>
                  </TouchableOpacity>

                  {req.task?._id &&
                    ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(req.task?.status) && (
                      <>
                        <TouchableOpacity
                          style={[styles.detailsBtn, { borderColor: COLORS.primaryDark, backgroundColor: '#F0FDF4' }]}
                          onPress={() =>
                            router.push({
                              pathname: '/qr-scanner',
                              params: { mode: 'VOLUNTEER_ID' },
                            })
                          }
                        >
                          <ShieldCheck size={14} color={COLORS.primaryDark} style={{ marginRight: 4 }} />
                          <Text style={[styles.detailsBtnText, { color: COLORS.primaryDark, fontWeight: '700' }]}>Verify Volunteer</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.acceptBtn}
                          onPress={() => handleShowPickupQr(req)}
                        >
                          <QrCode size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
                          <Text style={styles.acceptBtnText}>Show Pickup QR</Text>
                        </TouchableOpacity>
                      </>
                    )}

                  {isPending && (
                    <>
                      <TouchableOpacity
                        style={styles.proposeBtn}
                        onPress={() => {
                          setProposeRequestId(req._id);
                          setIsProposeModalOpen(true);
                        }}
                        disabled={isProcessing}
                      >
                        <Clock size={13} color={COLORS.primaryDark} style={{ marginRight: 3 }} />
                        <Text style={styles.proposeBtnText}>Propose Time</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => handleReject(req._id)}
                        disabled={isProcessing}
                      >
                        <XCircle size={14} color="#DC2626" style={{ marginRight: 3 }} />
                        <Text style={styles.rejectBtnText}>Reject</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={() => handleAccept(req._id)}
                        disabled={isProcessing}
                      >
                        {isProcessing ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Check size={14} color="#FFFFFF" strokeWidth={3} style={{ marginRight: 4 }} />
                            <Text style={styles.acceptBtnText}>Accept</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* REQUEST DETAILS MODAL */}
      <Modal
        visible={!!selectedRequest}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedRequest(null)}
      >
        {selectedRequest && (
          <View style={styles.modalRoot}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Request Details</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setSelectedRequest(null)}
              >
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Status Header */}
              <View style={styles.modalStatusRow}>
                <View style={[styles.statusBadge, { backgroundColor: getStatusBadge(selectedRequest.status).bg }]}>
                  <Text style={[styles.statusBadgeText, { color: getStatusBadge(selectedRequest.status).text }]}>
                    {getStatusBadge(selectedRequest.status).label}
                  </Text>
                </View>
                <Text style={styles.modalDateText}>
                  Created: {formatDateTime(selectedRequest.createdAt)}
                </Text>
              </View>

              {/* NGO Section */}
              <View style={styles.modalCard}>
                <Text style={styles.modalCardTitle}>Requesting Organization</Text>
                <Text style={styles.modalOrgName}>
                  {selectedRequest.recipient?.organizationName || selectedRequest.recipient?.name || 'Verified NGO'}
                </Text>
                <View style={styles.verifiedRow}>
                  <ShieldCheck size={13} color="#15803D" style={{ marginRight: 4 }} />
                  <Text style={styles.verifiedText}>FSSAI & BhojanSeva Verified Partner</Text>
                </View>
                <Text style={styles.modalOrgAddress}>
                  Destination: {selectedRequest.deliveryAddress || selectedRequest.recipient?.address || 'On file'}
                </Text>
                <TouchableOpacity
                  style={styles.modalCallBtn}
                  onPress={() => handleCallNGO(selectedRequest.recipient?.phone)}
                >
                  <Phone size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.modalCallBtnText}>Call NGO Representative</Text>
                </TouchableOpacity>
              </View>

              {/* Food Section */}
              <View style={styles.modalCard}>
                <Text style={styles.modalCardTitle}>Food Information</Text>
                <Text style={styles.modalFoodName}>
                  {selectedRequest.donation?.title || 'Surplus Meal'}
                </Text>
                <Text style={styles.modalFoodMeta}>
                  Claimed Quantity: {selectedRequest.requestedQuantity} {selectedRequest.donation?.unit || 'servings'}
                </Text>
                <Text style={styles.modalFoodMeta}>
                  People to Feed: {selectedRequest.peopleToFeed || selectedRequest.requestedQuantity}
                </Text>
                {selectedRequest.deliveryInstructions ? (
                  <Text style={styles.modalInstructions}>
                    Notes: {selectedRequest.deliveryInstructions}
                  </Text>
                ) : null}
              </View>

              {/* Actions in Modal if Pending */}
              {selectedRequest.status === 'PENDING' && (
                <View style={styles.modalActionRow}>
                  <TouchableOpacity
                    style={styles.modalRejectBtn}
                    onPress={() => handleReject(selectedRequest._id)}
                  >
                    <Text style={styles.modalRejectBtnText}>Reject Request</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.modalAcceptBtn}
                    onPress={() => handleAccept(selectedRequest._id)}
                  >
                    <Text style={styles.modalAcceptBtnText}>Accept Request</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </Modal>

      {/* PROPOSE TIME MODAL */}
      <Modal visible={isProposeModalOpen} animationType="fade" transparent>
        <View style={styles.backdrop}>
          <View style={styles.proposeModalSheet}>
            <View style={styles.proposeModalHeader}>
              <Text style={styles.proposeModalTitle}>Propose Pickup Window</Text>
              <TouchableOpacity onPress={() => setIsProposeModalOpen(false)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.proposeModalSub}>
              Suggest an alternate time that suits your kitchen schedule (e.g. "Today 4:00 PM - 5:30 PM"):
            </Text>

            <TextInput
              style={styles.proposeInput}
              placeholder="e.g. Today between 4:30 PM and 6:00 PM"
              placeholderTextColor="#94A3B8"
              value={proposedTimeText}
              onChangeText={setProposedTimeText}
            />

            <View style={styles.proposeModalBtns}>
              <TouchableOpacity
                style={styles.proposeCancelBtn}
                onPress={() => setIsProposeModalOpen(false)}
              >
                <Text style={styles.proposeCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.proposeSubmitBtn}
                onPress={submitProposeTime}
                disabled={actionLoadingId === proposeRequestId}
              >
                {actionLoadingId === proposeRequestId ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.proposeSubmitText}>Send Proposal</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* PICKUP QR MODAL */}
      <Modal
        visible={pickupQrModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickupQrModal((p) => ({ ...p, visible: false }))}
      >
        <View style={styles.backdrop}>
          <View style={[styles.proposeModalSheet, { alignItems: 'center', maxHeight: '90%' }]}>
            <View style={[styles.proposeModalHeader, { width: '100%' }]}>
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Leaf size={14} color={COLORS.primary} style={{ marginRight: 5 }} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: COLORS.primaryDark, letterSpacing: 0.5 }}>
                    BHOJANSEVA PASS
                  </Text>
                </View>
                <Text style={styles.proposeModalTitle}>Pickup Verification</Text>
              </View>
              <TouchableOpacity
                onPress={() => setPickupQrModal((p) => ({ ...p, visible: false }))}
              >
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {pickupQrModal.verified ? (
              <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                <View style={[styles.emptyIconCircle, { backgroundColor: '#DCFCE7', width: 68, height: 68 }]}>
                  <CheckCircle2 size={40} color={COLORS.primary} />
                </View>
                <Text style={[styles.proposeModalTitle, { marginTop: 12, color: COLORS.primaryDark }]}>
                  Pickup Verified! ✓
                </Text>
                <Text style={[styles.proposeModalSub, { textAlign: 'center', marginTop: 6, paddingHorizontal: 16 }]}>
                  The volunteer has verified food collection. The food is now safely in transit to the NGO.
                </Text>
                <TouchableOpacity
                  style={[styles.proposeSubmitBtn, { marginTop: 18, paddingHorizontal: 36 }]}
                  onPress={() => setPickupQrModal((p) => ({ ...p, visible: false }))}
                >
                  <Text style={styles.proposeSubmitText}>Close</Text>
                </TouchableOpacity>
              </View>
            ) : pickupQrModal.loading ? (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={{ marginTop: 10, color: COLORS.textSecondary, fontSize: 13 }}>
                  Generating secure Pickup QR...
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', width: '100%', paddingVertical: 4 }}>
                {/* Mission Summary Card */}
                <View style={styles.donorQrSummaryCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={styles.donorQrFoodTitle} numberOfLines={1}>
                      {pickupQrModal.foodTitle}
                    </Text>
                    <View style={styles.donorQrStatusPill}>
                      <Text style={styles.donorQrStatusText}>Awaiting Volunteer Scan</Text>
                    </View>
                  </View>

                  <View style={styles.donorQrDetailRow}>
                    <Text style={styles.donorQrDetailLabel}>Quantity</Text>
                    <Text style={styles.donorQrDetailVal}>
                      {pickupQrModal.quantity} {pickupQrModal.unit}
                    </Text>
                  </View>

                  <View style={styles.donorQrDetailRow}>
                    <Text style={styles.donorQrDetailLabel}>Recipient NGO</Text>
                    <Text style={styles.donorQrDetailVal}>{pickupQrModal.ngoName}</Text>
                  </View>

                  <View style={styles.donorQrDetailRow}>
                    <Text style={styles.donorQrDetailLabel}>Assigned Volunteer</Text>
                    <Text style={[styles.donorQrDetailVal, { color: COLORS.primaryDark, fontWeight: '800' }]}>
                      {pickupQrModal.volunteerName}
                    </Text>
                  </View>

                  <View style={styles.donorQrDetailRow}>
                    <Text style={styles.donorQrDetailLabel}>Task ID</Text>
                    <Text style={styles.donorQrDetailVal}>
                      #{pickupQrModal.taskId?.slice(-6)?.toUpperCase()}
                    </Text>
                  </View>
                </View>

                {/* QR Code Frame */}
                <View style={styles.donorQrBox}>
                  {pickupQrModal.qrPayload ? (
                    <QRCode
                      value={pickupQrModal.qrPayload}
                      size={185}
                      color="#0F172A"
                      backgroundColor="#FFFFFF"
                    />
                  ) : (
                    <ActivityIndicator size="large" color={COLORS.primary} />
                  )}
                </View>

                {/* Expiry countdown display */}
                <View style={styles.donorQrExpiryRow}>
                  <Clock size={13} color="#D97706" style={{ marginRight: 5 }} />
                  <Text style={styles.donorQrExpiryText}>
                    {pickupQrModal.timeLeft || 'Valid for pickup today'}
                  </Text>
                </View>

                <Text style={styles.donorQrNote}>
                  Present this QR to the assigned volunteer upon arrival to verify food handover.
                </Text>

                <TouchableOpacity
                  style={styles.donorQrCloseBtn}
                  onPress={() => setPickupQrModal((p) => ({ ...p, visible: false }))}
                >
                  <Text style={styles.donorQrCloseText}>Close</Text>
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
    backgroundColor: COLORS.background,
    paddingVertical: SPACING.sm,
  },
  filterScroll: {
    paddingHorizontal: SPACING.md,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 15,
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
    paddingTop: 2,
    paddingBottom: SPACING.xxl * 2,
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
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.lg,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: SPACING.md,
  },
  emptyActionBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  emptyActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  ngoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ngoAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ngoName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803D',
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: SPACING.sm + 2,
  },
  foodRow: {
    flexDirection: 'row',
  },
  foodThumb: {
    width: 68,
    height: 68,
    borderRadius: RADIUS.md,
    backgroundColor: '#F1F5F9',
  },
  foodInfo: {
    flex: 1,
    marginLeft: 12,
  },
  foodTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 3,
  },
  foodQty: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  timeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  timeMetaText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  locationMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  locationMetaText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: SPACING.md,
    gap: 6,
  },
  detailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  detailsBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  contactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  contactBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  proposeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  proposeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  rejectBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    marginLeft: 'auto',
  },
  acceptBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Details Modal
  modalRoot: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flex: 1,
    padding: SPACING.md,
  },
  modalStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  modalDateText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  modalCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  modalOrgName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 3,
  },
  modalOrgAddress: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 6,
    lineHeight: 18,
  },
  modalCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderRadius: RADIUS.full,
    paddingVertical: 10,
    marginTop: 12,
  },
  modalCallBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalFoodName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  modalFoodMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  modalInstructions: {
    fontSize: 12,
    color: '#0284C7',
    backgroundColor: '#E0F2FE',
    padding: 8,
    borderRadius: RADIUS.sm,
    marginTop: 8,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: SPACING.md,
  },
  modalRejectBtn: {
    flex: 1,
    backgroundColor: '#FEE2E2',
    paddingVertical: 12,
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  modalRejectBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
  modalAcceptBtn: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 12,
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  modalAcceptBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  // Propose Modal
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  proposeModalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    ...SHADOWS.md,
  },
  proposeModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  proposeModalTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  proposeModalSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    lineHeight: 18,
  },
  proposeInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  proposeModalBtns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  proposeCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  proposeCancelText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  proposeSubmitBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  proposeSubmitText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  donorQrSummaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    width: '100%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  donorQrFoodTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  donorQrStatusPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  donorQrStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
  },
  donorQrDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  donorQrDetailLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  donorQrDetailVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  donorQrBox: {
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  donorQrExpiryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  donorQrExpiryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  donorQrNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
    paddingHorizontal: 16,
  },
  donorQrCloseBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.full,
    paddingVertical: 12,
    paddingHorizontal: 36,
    alignItems: 'center',
    marginTop: 14,
    width: '90%',
  },
  donorQrCloseText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
