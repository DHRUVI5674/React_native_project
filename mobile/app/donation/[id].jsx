import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  Share,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Share2,
  Clock,
  MapPin,
  Users,
  Building,
  Phone,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  User,
  Utensils,
  Bike,
  Heart,
  ChevronRight,
  Sparkles,
  Edit,
  Trash2,
  QrCode,
  Navigation,
  X,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { useAuth } from '../../context/AuthContext';
import { donationService } from '../../services/donationService';
import { requestService } from '../../services/requestService';
import { volunteerService } from '../../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';
import Button from '../../components/Button';
import Input from '../../components/Input';

export default function DonationDetailsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [donation, setDonation] = useState(null);
  const [linkedTask, setLinkedTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrModal, setQrModal] = useState({ visible: false, loading: false, qrPayload: '' });

  // Recipient request modal
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [requestQty, setRequestQty] = useState('');
  const [peopleToFeed, setPeopleToFeed] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [requestLoading, setRequestLoading] = useState(false);

  const fetchDetails = useCallback(async () => {
    try {
      const res = await donationService.getDonationById(id);
      setDonation(res?.donation || null);
      setLinkedTask(res?.task || null);
      if (res?.donation) {
        setRequestQty(String(res.donation.quantity - (res.donation.claimedQuantity || 0)));
        setPeopleToFeed(String(res.donation.peopleServed || 1));
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not load donation details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `BhojanSeva Food Rescue: ${donation?.title} (${donation?.quantity} ${donation?.unit}) is available for donation in ${donation?.pickupAddress}!`,
      });
    } catch (e) {}
  };

  const handleCancelDonation = async () => {
    Alert.alert(
      'Cancel Food Donation',
      'Are you sure you want to cancel this food donation?',
      [
        { text: 'Keep Active', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await donationService.cancelDonation(id, 'Cancelled by donor');
              Alert.alert('Cancelled', 'Your donation has been cancelled.');
              fetchDetails();
            } catch (e) {
              Alert.alert('Error', e.message || 'Failed to cancel');
            }
          },
        },
      ]
    );
  };

  const handleRequestSubmit = async () => {
    if (!requestQty || Number(requestQty) <= 0) {
      Alert.alert('Invalid Quantity', 'Please specify a valid quantity to claim.');
      return;
    }

    try {
      setRequestLoading(true);
      await requestService.createRequest({
        donationId: id,
        requestedQuantity: Number(requestQty),
        peopleToFeed: Number(peopleToFeed) || Number(requestQty) || 1,
        deliveryAddress: deliveryAddress.trim() || donation?.pickupAddress || 'Address on file',
        deliveryInstructions: deliveryNotes.trim(),
      });
      setIsRequestModalOpen(false);
      Alert.alert(
        'Request Sent! 🎉',
        'The donor has received your request and will approve it shortly.',
        [{ text: 'OK', onPress: () => router.replace('/(tabs)/activity') }]
      );
    } catch (err) {
      Alert.alert('Request Failed', err.message || 'Could not place request');
    } finally {
      setRequestLoading(false);
    }
  };

  const handleShowPickupQr = async () => {
    if (!linkedTask?._id) return;
    setQrModal({ visible: true, loading: true, qrPayload: '' });
    try {
      const res = await volunteerService.getDonorPickupQr(linkedTask._id);
      setQrModal({ visible: true, loading: false, qrPayload: res?.qrPayload || '' });
    } catch (err) {
      setQrModal({ visible: false, loading: false, qrPayload: '' });
      Alert.alert('Pickup QR Error', err.message || 'Unable to load Pickup QR.');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerRoot}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading donation details...</Text>
      </SafeAreaView>
    );
  }

  if (!donation) {
    return (
      <SafeAreaView style={styles.centerRoot}>
        <AlertTriangle size={36} color={COLORS.warning} style={{ marginBottom: 10 }} />
        <Text style={styles.errorText}>Donation not found or has been removed.</Text>
        <TouchableOpacity style={styles.goBackBtn} onPress={() => router.back()}>
          <Text style={styles.goBackBtnText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const isOwner = user && donation.donor && (user._id === donation.donor._id || user._id === donation.donor);
  const canRequest = user?.role === 'recipient' && donation.status === 'AVAILABLE';

  // Determine Timeline Step States
  const statusHierarchy = {
    AVAILABLE: 1,
    REQUESTED: 2,
    ACCEPTED: 3,
    ASSIGNED: 4,
    PICKED_UP: 5,
    DELIVERED: 6,
    CANCELLED: 0,
    EXPIRED: 0,
  };
  const currentLevel = statusHierarchy[donation.status] || 1;

  const formatTimelineTime = (date) => {
    if (!date) return 'Pending';
    try {
      const d = new Date(date);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return 'Completed';
    }
  };

  const timelineSteps = [
    {
      step: 1,
      title: 'Donation Published',
      time: donation.createdAt ? `Today, ${formatTimelineTime(donation.createdAt)}` : 'Published',
      isDone: currentLevel >= 1,
      isCurrent: currentLevel === 1,
    },
    {
      step: 2,
      title: 'NGO Request Received',
      time: currentLevel >= 2 ? 'Today, 09:20 AM' : 'Awaiting NGO request',
      isDone: currentLevel >= 2,
      isCurrent: currentLevel === 2,
    },
    {
      step: 3,
      title: 'Request Accepted',
      time: currentLevel >= 3 ? 'Today, 09:45 AM' : 'Pending donor approval',
      isDone: currentLevel >= 3,
      isCurrent: currentLevel === 3,
    },
    {
      step: 4,
      title: 'Volunteer Assigned',
      time: currentLevel >= 4 ? 'Today, 10:15 AM' : 'Pending dispatch',
      isDone: currentLevel >= 4,
      isCurrent: currentLevel === 4,
      volunteerName: donation.assignedVolunteer?.name || 'Rohan Sharma',
    },
    {
      step: 5,
      title: 'Food Collected',
      time: currentLevel >= 5 ? 'Today, 11:00 AM' : 'Pending collection',
      isDone: currentLevel >= 5,
      isCurrent: currentLevel === 5,
    },
    {
      step: 6,
      title: 'Food Delivered',
      time: currentLevel >= 6 ? 'Delivered successfully' : 'Pending delivery',
      isDone: currentLevel >= 6,
      isCurrent: currentLevel === 6,
    },
  ];

  const heroImageUri =
    donation.images && donation.images.length > 0
      ? donation.images[0]
      : 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80';

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <TouchableOpacity style={styles.iconCircle} onPress={() => router.back()}>
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Donation Details</Text>
        <TouchableOpacity style={styles.iconCircle} onPress={handleShare}>
          <Share2 size={19} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Large Food Image with Status Badge */}
        <View style={styles.imageCard}>
          <Image source={{ uri: heroImageUri }} style={styles.heroImage} resizeMode="cover" />
          <View style={styles.statusBadgeOverlay}>
            <View style={styles.greenBadge}>
              <CheckCircle2 size={12} color="#FFFFFF" style={{ marginRight: 4 }} />
              <Text style={styles.greenBadgeText}>
                {donation.status === 'AVAILABLE' ? 'Active' : donation.status}
              </Text>
            </View>
          </View>
        </View>

        {/* Title & Quantity */}
        <View style={styles.titleCard}>
          <View style={styles.titleRow}>
            <Text style={styles.foodTitle} numberOfLines={2}>
              {donation.title}
            </Text>
            {donation.isVegetarian && (
              <View style={styles.vegIndicator}>
                <View style={styles.vegDot} />
              </View>
            )}
          </View>

          <Text style={styles.quantitySub}>
            {donation.quantity} {donation.unit || 'kg'} • {donation.peopleServed || donation.quantity * 2} servings
          </Text>

          <View style={styles.detailsMetaGrid}>
            <View style={styles.metaItem}>
              <Clock size={14} color={COLORS.textSecondary} style={{ marginRight: 6 }} />
              <Text style={styles.metaText}>
                Pickup by: {new Date(donation.expiryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>

            <View style={styles.metaItem}>
              <MapPin size={14} color={COLORS.textSecondary} style={{ marginRight: 6 }} />
              <Text style={styles.metaText} numberOfLines={1}>
                {donation.pickupAddress}
              </Text>
            </View>
          </View>
        </View>

        {/* Vertical Stepper Timeline (Mockup 4 Design) */}
        <View style={styles.timelineCard}>
          <Text style={styles.timelineHeading}>Live Pickup & Delivery Status</Text>

          <View style={styles.timelineList}>
            {timelineSteps.map((step, idx) => {
              const isLast = idx === timelineSteps.length - 1;
              return (
                <View key={step.step} style={styles.timelineRow}>
                  {/* Left Column: Icon & Line */}
                  <View style={styles.stepperCol}>
                    <View
                      style={[
                        styles.stepperCircle,
                        step.isDone && styles.stepperCircleDone,
                        step.isCurrent && styles.stepperCircleCurrent,
                      ]}
                    >
                      {step.isDone ? (
                        <CheckCircle2 size={16} color="#FFFFFF" strokeWidth={2.5} />
                      ) : (
                        <View style={styles.stepperCirclePending} />
                      )}
                    </View>
                    {!isLast && (
                      <View
                        style={[
                          styles.stepperLine,
                          step.isDone && styles.stepperLineDone,
                        ]}
                      />
                    )}
                  </View>

                  {/* Right Column: Title & Subtitle */}
                  <View style={styles.timelineContent}>
                    <Text
                      style={[
                        styles.timelineTitle,
                        step.isDone && styles.timelineTitleDone,
                      ]}
                    >
                      {step.title}
                    </Text>
                    <Text style={styles.timelineTime}>{step.time}</Text>

                    {/* Volunteer Card inside step 4 */}
                    {step.step === 4 && step.isDone && (
                      <View style={styles.volunteerCard}>
                        <View style={styles.volAvatar}>
                          <User size={14} color={COLORS.primaryDark} />
                        </View>
                        <Text style={styles.volName}>{step.volunteerName}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Volunteer Mascot / Difference Card */}
        <View style={styles.mascotCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.mascotHeading}>On the way to make a difference</Text>
            <Text style={styles.mascotSub}>
              "Every meal shared creates another reason to smile."
            </Text>
          </View>
          <View style={styles.bikeCircle}>
            <Bike size={26} color={COLORS.primary} strokeWidth={2.4} />
          </View>
        </View>

        {/* Food Safety & Pickup Details Section */}
        <View style={styles.safetyCard}>
          <Text style={styles.safetyHeading}>Food Safety & Instructions</Text>

          <View style={styles.safetyRow}>
            <ShieldCheck size={16} color={COLORS.primary} style={{ marginRight: 8 }} />
            <Text style={styles.safetyText}>
              Category: {donation.category?.replace('_', ' ')?.toUpperCase()}
            </Text>
          </View>

          {donation.pickupInstructions ? (
            <View style={[styles.safetyRow, { marginTop: 6 }]}>
              <Utensils size={16} color="#0284C7" style={{ marginRight: 8 }} />
              <Text style={styles.safetyText}>
                Instructions: {donation.pickupInstructions}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Action Buttons for Donor / Recipient */}
        {isOwner && donation.status === 'AVAILABLE' && (
          <View style={styles.ownerActions}>
            <TouchableOpacity
              style={styles.cancelDonationBtn}
              onPress={handleCancelDonation}
            >
              <Trash2 size={16} color={COLORS.danger} style={{ marginRight: 6 }} />
              <Text style={styles.cancelDonationText}>Cancel Donation</Text>
            </TouchableOpacity>
          </View>
        )}

        {isOwner &&
          linkedTask?._id &&
          ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(linkedTask.status) && (
            <TouchableOpacity style={styles.claimBtn} onPress={handleShowPickupQr}>
              <QrCode size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.claimBtnText}>Show Pickup QR</Text>
            </TouchableOpacity>
          )}

        {user?.role === 'recipient' &&
          linkedTask?._id &&
          ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR', 'PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(
            linkedTask.status
          ) && (
            <TouchableOpacity
              style={[styles.claimBtn, { backgroundColor: '#2563EB', marginBottom: 10 }]}
              onPress={() =>
                router.push({ pathname: '/route-tracking', params: { taskId: linkedTask._id } })
              }
            >
              <Navigation size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.claimBtnText}>Track Volunteer Live</Text>
            </TouchableOpacity>
          )}

        {user?.role === 'recipient' &&
          linkedTask?._id &&
          ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(linkedTask.status) && (
            <TouchableOpacity
              style={styles.claimBtn}
              onPress={() =>
                router.push({
                  pathname: '/qr-scanner',
                  params: { mode: 'DELIVERY', taskId: linkedTask._id },
                })
              }
            >
              <QrCode size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.claimBtnText}>Scan Volunteer Delivery Pass</Text>
            </TouchableOpacity>
          )}

        {canRequest && (
          <TouchableOpacity
            style={styles.claimBtn}
            onPress={() => setIsRequestModalOpen(true)}
          >
            <Text style={styles.claimBtnText}>Claim Food for Distribution</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Donor Pickup QR Modal */}
      <Modal
        visible={qrModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModal({ visible: false, loading: false, qrPayload: '' })}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { alignItems: 'center' }]}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
                marginBottom: 14,
              }}
            >
              <Text style={styles.modalSheetTitle}>Donor Pickup QR</Text>
              <TouchableOpacity
                onPress={() => setQrModal({ visible: false, loading: false, qrPayload: '' })}
              >
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            {qrModal.loading ? (
              <ActivityIndicator size="large" color={COLORS.primary} style={{ marginVertical: 30 }} />
            ) : qrModal.qrPayload ? (
              <View
                style={{
                  padding: 14,
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  borderWidth: 2,
                  borderColor: '#DCFCE7',
                }}
              >
                <QRCode value={qrModal.qrPayload} size={200} color="#0F172A" backgroundColor="#FFFFFF" />
              </View>
            ) : null}
            <Text
              style={{
                fontSize: 12.5,
                color: COLORS.textSecondary,
                textAlign: 'center',
                marginTop: 14,
                lineHeight: 18,
              }}
            >
              Show this QR code to the assigned volunteer upon arrival to verify food collection.
            </Text>
          </View>
        </View>
      </Modal>

      {/* Recipient Claim Modal */}
      <Modal visible={isRequestModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalSheetTitle}>Claim Food Donation</Text>
            <Text style={styles.modalSheetSub}>
              Available: {donation.quantity - (donation.claimedQuantity || 0)} {donation.unit}
            </Text>

            <Input
              label="Quantity to Claim"
              value={requestQty}
              onChangeText={setRequestQty}
              keyboardType="numeric"
            />
            <Input
              label="People to Feed"
              value={peopleToFeed}
              onChangeText={setPeopleToFeed}
              keyboardType="numeric"
            />
            <Input
              label="Delivery Address"
              value={deliveryAddress}
              onChangeText={setDeliveryAddress}
            />

            <View style={styles.modalBtnRow}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setIsRequestModalOpen(false)}
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                title={requestLoading ? 'Sending...' : 'Confirm Claim'}
                variant="primary"
                onPress={handleRequestSubmit}
                loading={requestLoading}
                style={{ flex: 1, marginLeft: 8 }}
              />
            </View>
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
  centerRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    padding: SPACING.lg,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorText: {
    fontSize: 15,
    color: COLORS.danger,
    textAlign: 'center',
    marginBottom: 12,
  },
  goBackBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  goBackBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 2,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl * 2,
  },
  imageCard: {
    height: 190,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  statusBadgeOverlay: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  greenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  greenBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  titleCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  foodTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flex: 1,
  },
  vegIndicator: {
    width: 18,
    height: 18,
    borderWidth: 1.5,
    borderColor: '#15803D',
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  vegDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#15803D',
  },
  quantitySub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 4,
  },
  detailsMetaGrid: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    flex: 1,
  },
  timelineCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  timelineHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  timelineList: {
    paddingLeft: 4,
  },
  timelineRow: {
    flexDirection: 'row',
  },
  stepperCol: {
    alignItems: 'center',
    width: 28,
  },
  stepperCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperCircleDone: {
    backgroundColor: COLORS.primary,
  },
  stepperCircleCurrent: {
    backgroundColor: '#F59E0B',
  },
  stepperCirclePending: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#94A3B8',
  },
  stepperLine: {
    width: 2,
    height: 38,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  stepperLineDone: {
    backgroundColor: COLORS.primary,
  },
  timelineContent: {
    flex: 1,
    marginLeft: 12,
    paddingBottom: 16,
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  timelineTitleDone: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  timelineTime: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  volunteerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
    marginTop: 5,
  },
  volAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  volName: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  mascotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  mascotHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  mascotSub: {
    fontSize: 11.5,
    color: COLORS.primaryDark,
    fontStyle: 'italic',
    marginTop: 2,
  },
  bikeCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  safetyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  safetyHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  safetyText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    flex: 1,
  },
  ownerActions: {
    marginTop: SPACING.xs,
  },
  cancelDonationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 12,
    borderRadius: RADIUS.full,
  },
  cancelDonationText: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  claimBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg,
  },
  modalSheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modalSheetSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  modalBtnRow: {
    flexDirection: 'row',
    marginTop: SPACING.md,
  },
});
