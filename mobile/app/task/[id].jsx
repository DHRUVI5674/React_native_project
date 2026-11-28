import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  MapPin,
  Phone,
  CheckCircle2,
  Truck,
  Building,
  Clock,
  Users,
  Utensils,
  Leaf,
  ShieldCheck,
  QrCode,
  Map,
  Sparkles,
  Share2,
  X,
  RefreshCw,
  AlertCircle,
  Compass,
  Lock,
  LogOut,
  Calendar,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { volunteerService } from '../../services/volunteerService';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80';

export default function MissionDetailsScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Safely extract taskId from dynamic route param or query params
  const rawId = params?.id || params?.taskId || params?.missionId;
  const taskId = Array.isArray(rawId) ? rawId[0] : (rawId ? String(rawId).trim() : null);

  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null); // { type: 'NOT_FOUND'|'UNAUTHORIZED'|'CLAIMED'|'NETWORK'|'SERVER', message: string }

  // Mission Pass QR modal state
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);

  const loadMissionPass = useCallback(async () => {
    if (!taskId) return;
    try {
      setQrLoading(true);
      const isPost = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(task?.status);
      let res;
      if (isPost) {
        res = await volunteerService.getDeliveryQr(taskId);
      } else {
        res = await volunteerService.getMissionPass(taskId);
      }
      setQrData(res?.deliveryPass || res);
    } catch (err) {
      console.warn('[MissionDetails] Pass load error:', err.message);
      Alert.alert('Pass Error', err.message || 'Could not load mission pass.');
    } finally {
      setQrLoading(false);
    }
  }, [taskId, task?.status]);

  const fetchTaskDetails = useCallback(async (isSilent = false) => {
    if (!taskId || taskId === 'undefined' || taskId === 'null') {
      setLoading(false);
      setErrorInfo({
        type: 'NOT_FOUND',
        message: 'Invalid mission ID. Please select a mission from Available Tasks.',
      });
      return;
    }

    try {
      if (!isSilent) setLoading(true);
      setErrorInfo(null);

      const res = await volunteerService.getTaskDetails(taskId);
      if (res?.task) {
        setTask(res.task);
      } else {
        throw new Error('Mission details could not be retrieved.');
      }
    } catch (err) {
      console.warn('[MissionDetails] Fetch error:', err.message, 'status:', err.statusCode);

      const status = err.statusCode || err.response?.status;
      if (status === 404) {
        setErrorInfo({
          type: 'NOT_FOUND',
          message: 'This food rescue mission does not exist or may have been completed/cancelled.',
        });
      } else if (status === 401) {
        setErrorInfo({
          type: 'UNAUTHORIZED',
          message: 'Your session has expired. Please log in again to access this mission.',
        });
      } else if (status === 403 || status === 409) {
        setErrorInfo({
          type: 'CLAIMED',
          message: 'This mission has already been claimed by another volunteer.',
        });
      } else if (!err.response) {
        // Network or connection failure: try cached fallback from myTasks
        try {
          const cached = await volunteerService.getMyTasks();
          const match = (cached?.tasks || []).find((t) => t._id === taskId);
          if (match) {
            setTask(match);
            return;
          }
        } catch (e) {}

        setErrorInfo({
          type: 'NETWORK',
          message: 'Cannot connect to BhojanSeva server. Please check your internet connection.',
        });
      } else {
        setErrorInfo({
          type: 'SERVER',
          message: err.message || 'An unexpected error occurred while loading this mission.',
        });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [taskId]);

  // Refresh task details when returning from scanner / tracking
  useEffect(() => {
    fetchTaskDetails();
  }, [fetchTaskDetails]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTaskDetails(true);
  };

  // Granular status transition helper
  const handleTransition = async (actionFn, title, message) => {
    if (actionLoading || !taskId) return;
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            setActionLoading(true);
            const res = await actionFn(taskId);
            if (res?.task) {
              setTask(res.task);
            } else {
              await fetchTaskDetails(true);
            }
          } catch (err) {
            Alert.alert('Error', err.message || 'Could not update mission status.');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  // 1. Accept Mission Action
  const handleAcceptMission = async () => {
    if (actionLoading || !taskId) return;

    Alert.alert(
      'Claim This Mission',
      'Are you sure you want to accept this food rescue mission? You will be responsible for picking up and delivering it to the recipient NGO.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept Mission',
          onPress: async () => {
            try {
              setActionLoading(true);
              const res = await volunteerService.acceptTask(taskId);
              if (res?.task) {
                setTask(res.task);
              } else {
                await fetchTaskDetails(true);
              }
              Alert.alert(
                'Mission Accepted! 🎉',
                "Head to the donor location. When you arrive, scan the donor's Pickup QR to verify collection."
              );
            } catch (e) {
              const status = e.statusCode || e.response?.status;
              if (status === 409) {
                Alert.alert(
                  'Mission Already Claimed',
                  'Another volunteer has just claimed this mission. Please check other available opportunities.',
                  [{ text: 'Find Available Tasks', onPress: () => router.push('/(tabs)/donations') }]
                );
                fetchTaskDetails(true);
              } else {
                Alert.alert('Cannot Claim Mission', e.message || 'An error occurred while claiming this mission.');
              }
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  // 4. Release / Cancel Mission Action
  const handleReleaseMission = async () => {
    if (actionLoading || !taskId) return;

    Alert.alert(
      'Release This Mission?',
      'If you are unable to complete this delivery, releasing it allows another nearby volunteer to claim and deliver the food.',
      [
        { text: 'Keep Mission', style: 'cancel' },
        {
          text: 'Release Mission',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(true);
              await volunteerService.cancelTask(taskId, 'Volunteer released mission');
              Alert.alert('Mission Released', 'This task is now open for other volunteers to claim.');
              router.replace('/(tabs)/activity');
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not release mission.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const openNavigation = (address) => {
    if (!address) return;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert('Navigation', 'Could not launch Google Maps.');
    });
  };

  const callPhone = (phone) => {
    if (!phone) {
      Alert.alert('No Phone', 'No contact phone number provided for this party.');
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() => {
      Alert.alert('Error', 'Unable to dial phone.');
    });
  };

  // Loading State
  if (loading && !task) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading mission details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Error State: Handled cleanly without generic "Not Found" for server/network errors
  if (errorInfo && !task) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.circleBtn} onPress={() => router.back()}>
            <ArrowLeft size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Mission Status</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.errorContentBox}>
          {errorInfo.type === 'NOT_FOUND' && (
            <>
              <View style={[styles.errorIconCircle, { backgroundColor: '#FEE2E2' }]}>
                <AlertCircle size={40} color={COLORS.danger} />
              </View>
              <Text style={styles.errorTitle}>Mission Not Found</Text>
              <Text style={styles.errorSub}>{errorInfo.message}</Text>
              <TouchableOpacity
                style={styles.errorCtaBtn}
                onPress={() => router.push('/(tabs)/donations')}
              >
                <Compass size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.errorCtaText}>Browse Available Missions</Text>
              </TouchableOpacity>
            </>
          )}

          {errorInfo.type === 'UNAUTHORIZED' && (
            <>
              <View style={[styles.errorIconCircle, { backgroundColor: '#FEF3C7' }]}>
                <Lock size={40} color="#D97706" />
              </View>
              <Text style={styles.errorTitle}>Authentication Required</Text>
              <Text style={styles.errorSub}>{errorInfo.message}</Text>
              <TouchableOpacity
                style={styles.errorCtaBtn}
                onPress={() => router.replace('/(auth)/login')}
              >
                <LogOut size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.errorCtaText}>Go to Login</Text>
              </TouchableOpacity>
            </>
          )}

          {errorInfo.type === 'CLAIMED' && (
            <>
              <View style={[styles.errorIconCircle, { backgroundColor: '#DCFCE7' }]}>
                <CheckCircle2 size={40} color={COLORS.primary} />
              </View>
              <Text style={styles.errorTitle}>Mission Already Claimed</Text>
              <Text style={styles.errorSub}>{errorInfo.message}</Text>
              <TouchableOpacity
                style={styles.errorCtaBtn}
                onPress={() => router.push('/(tabs)/donations')}
              >
                <Compass size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.errorCtaText}>Find Other Missions</Text>
              </TouchableOpacity>
            </>
          )}

          {(errorInfo.type === 'NETWORK' || errorInfo.type === 'SERVER') && (
            <>
              <View style={[styles.errorIconCircle, { backgroundColor: '#F1F5F9' }]}>
                <RefreshCw size={40} color={COLORS.textSecondary} />
              </View>
              <Text style={styles.errorTitle}>Unable to Load Mission</Text>
              <Text style={styles.errorSub}>{errorInfo.message}</Text>
              <TouchableOpacity
                style={styles.errorCtaBtn}
                onPress={() => fetchTaskDetails()}
              >
                <RefreshCw size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.errorCtaText}>Retry Loading</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity style={styles.backLinkBtn} onPress={() => router.back()}>
            <Text style={styles.backLinkText}>Return to Previous Screen</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Active Mission Data
  const donation = task?.donation || {};
  const donor = donation.donor || {};
  const recipient = task?.request?.recipient || {};
  const donorName = donor.organizationName || donor.name || 'Local Food Donor';
  const ngoName = task?.recipientContact?.name || recipient.organizationName || recipient.name || 'Community Shelter NGO';
  const donorPhone = donor.phone || task?.donorContact?.phone;
  const ngoPhone = recipient.phone || task?.recipientContact?.phone;

  const currentUserId = user?._id?.toString();
  const assignedVolId = task?.volunteer?._id?.toString() || task?.volunteer?.toString();
  const isAssignedToMe = Boolean(assignedVolId && currentUserId && assignedVolId === currentUserId);
  const isAvailableForClaim = task?.status === 'ASSIGNED' && !assignedVolId;
  const isClaimedByOther = Boolean(assignedVolId && !isAssignedToMe && user?.role !== 'admin');
  const isPrePickup = ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR'].includes(task?.status);
  const isPostPickup = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(task?.status);
  const isDelivered = task?.status === 'DELIVERED';
  const isCancelled = task?.status === 'CANCELLED';

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <TouchableOpacity style={styles.circleBtn} onPress={() => router.back()}>
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mission Details</Text>
        <TouchableOpacity style={styles.circleBtn} onPress={() => fetchTaskDetails(true)}>
          <RefreshCw size={17} color={COLORS.textPrimary} />
        </TouchableOpacity>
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
        {/* Claimed by other banner */}
        {isClaimedByOther && (
          <View style={styles.claimedNoticeBox}>
            <AlertCircle size={20} color="#D97706" style={{ marginRight: 8 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.claimedNoticeTitle}>Mission Already Claimed</Text>
              <Text style={styles.claimedNoticeSub}>
                Another volunteer is currently handling this food rescue delivery.
              </Text>
            </View>
          </View>
        )}

        {/* Food Banner Image */}
        <View style={styles.imageCard}>
          <Image
            source={{ uri: donation.images?.[0] || DEFAULT_FOOD_IMG }}
            style={styles.foodImg}
            resizeMode="cover"
          />
          <View style={styles.imageOverlayBadge}>
            <Text style={styles.imageBadgeText}>
              {(donation.category || 'FOOD RESCUE').replace(/_/g, ' ').toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Section A: Food Information */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{donation.title || 'Surplus Meal Batch'}</Text>
          {donation.description ? (
            <Text style={styles.cardDesc}>{donation.description}</Text>
          ) : null}

          <View style={styles.foodMetaRow}>
            <View style={styles.metaPill}>
              <Utensils size={13} color={COLORS.primary} style={{ marginRight: 5 }} />
              <Text style={styles.metaPillText}>
                {donation.quantity} {donation.unit || 'servings'}
              </Text>
            </View>

            <View style={styles.metaPill}>
              <Users size={13} color={COLORS.primary} style={{ marginRight: 5 }} />
              <Text style={styles.metaPillText}>~{donation.peopleServed || 12} servings</Text>
            </View>

            <View style={styles.metaPill}>
              <Leaf
                size={13}
                color={donation.isVegetarian ? '#16A34A' : '#DC2626'}
                style={{ marginRight: 5 }}
              />
              <Text
                style={[
                  styles.metaPillText,
                  { color: donation.isVegetarian ? '#16A34A' : '#DC2626' },
                ]}
              >
                {donation.isVegetarian ? 'Vegetarian' : 'Non-Veg'}
              </Text>
            </View>
          </View>

          {donation.expiryTime && (
            <View style={styles.expiryBox}>
              <Clock size={14} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.expiryText}>
                Pickup Deadline: {new Date(donation.expiryTime).toLocaleString()}
              </Text>
            </View>
          )}
        </View>

        {/* Section B: Pickup Information (Donor) */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Building size={18} color={COLORS.primary} style={{ marginRight: 6 }} />
            <Text style={styles.cardHeading}>Pickup Location (Donor)</Text>
          </View>

          <Text style={styles.partyName}>{donorName}</Text>
          <View style={styles.addressRow}>
            <MapPin size={14} color={COLORS.textSecondary} style={{ marginRight: 6, marginTop: 2 }} />
            <Text style={styles.addressText}>{task?.pickupAddress || 'Address on file'}</Text>
          </View>

          {donation.pickupInstructions ? (
            <View style={styles.instructionsBox}>
              <Text style={styles.instructionsLabel}>Pickup Notes:</Text>
              <Text style={styles.instructionsText}>{donation.pickupInstructions}</Text>
            </View>
          ) : null}

          <View style={styles.partyActionRow}>
            <TouchableOpacity style={styles.callBtn} onPress={() => callPhone(donorPhone)}>
              <Phone size={14} color={COLORS.primaryDark} style={{ marginRight: 5 }} />
              <Text style={styles.callBtnText}>Call Donor</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.navBtn} onPress={() => openNavigation(task?.pickupAddress)}>
              <Map size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
              <Text style={styles.navBtnText}>Navigate to Donor</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Section C: Delivery Information (NGO) */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Building size={18} color="#2563EB" style={{ marginRight: 6 }} />
            <Text style={styles.cardHeading}>Destination (Recipient NGO)</Text>
          </View>

          <Text style={styles.partyName}>{ngoName}</Text>
          <View style={styles.addressRow}>
            <MapPin size={14} color={COLORS.textSecondary} style={{ marginRight: 6, marginTop: 2 }} />
            <Text style={styles.addressText}>{task?.deliveryAddress || 'Address on file'}</Text>
          </View>

          {task?.request?.deliveryInstructions ? (
            <View style={styles.instructionsBox}>
              <Text style={styles.instructionsLabel}>Delivery Instructions:</Text>
              <Text style={styles.instructionsText}>{task.request.deliveryInstructions}</Text>
            </View>
          ) : null}

          <View style={styles.partyActionRow}>
            <TouchableOpacity style={styles.callBtn} onPress={() => callPhone(ngoPhone)}>
              <Phone size={14} color={COLORS.primaryDark} style={{ marginRight: 5 }} />
              <Text style={styles.callBtnText}>Call NGO</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.navBtn} onPress={() => openNavigation(task?.deliveryAddress)}>
              <Map size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
              <Text style={styles.navBtnText}>Navigate to NGO</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Section D: Mission Timeline Progress */}
        <View style={styles.card}>
          <Text style={[styles.cardHeading, { marginBottom: 12 }]}>Mission Lifecycle</Text>

          {[
            { label: 'Mission Created', done: true, time: task?.createdAt },
            { label: 'Volunteer Assigned', done: Boolean(task?.volunteer), time: task?.acceptedAt },
            { label: 'Food Pickup Verified', done: task?.pickupVerificationStatus === 'VERIFIED' || isPostPickup || isDelivered, time: task?.pickupVerifiedAt || task?.pickupTime },
            { label: 'Delivery Verified by NGO', done: task?.deliveryVerificationStatus === 'VERIFIED' || isDelivered, time: task?.deliveredAt || task?.deliveredTime },
          ].map((step, idx) => (
            <View key={step.label} style={styles.stepRow}>
              <View style={[styles.stepCircle, step.done && styles.stepCircleActive]}>
                {step.done ? <CheckCircle2 size={13} color="#FFFFFF" /> : <View style={styles.stepDot} />}
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.stepLabel, step.done && styles.stepLabelActive]}>
                  {step.label}
                </Text>
                {step.time ? (
                  <Text style={styles.stepTime}>
                    {new Date(step.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>

        {/* =========================================================================
            DYNAMIC STATUS-DEPENDENT ACTIONS
            ========================================================================= */}

        {/* 1. AVAILABLE → Accept Mission */}
        {isAvailableForClaim && (
          <TouchableOpacity
            style={styles.claimBtn}
            onPress={handleAcceptMission}
            disabled={actionLoading}
            activeOpacity={0.88}
          >
            {actionLoading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Truck size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                <Text style={styles.claimBtnText}>Accept Mission</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* 2. PRE-PICKUP (ACCEPTED / EN_ROUTE_TO_DONOR / ARRIVED_AT_DONOR) */}
        {isAssignedToMe && isPrePickup && (
          <View style={styles.actionGroup}>
            {task?.status === 'ACCEPTED' && (
              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={() =>
                  handleTransition(
                    volunteerService.startPickupRoute,
                    'Start Pickup Journey?',
                    'Confirm you are heading to the donor pickup address.'
                  )
                }
                disabled={actionLoading}
                activeOpacity={0.88}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Truck size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.primaryActionText}>Start Pickup Journey</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            {task?.status === 'EN_ROUTE_TO_DONOR' && (
              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: '#7C3AED' }]}
                onPress={() =>
                  handleTransition(
                    volunteerService.arriveAtDonor,
                    'Arrived at Pickup?',
                    'Confirm you have arrived at the donor location.'
                  )
                }
                disabled={actionLoading}
                activeOpacity={0.88}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircle2 size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.primaryActionText}>Arrived at Pickup</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={
                task?.status === 'ARRIVED_AT_DONOR'
                  ? styles.primaryActionBtn
                  : styles.secondaryActionBtn
              }
              onPress={() =>
                router.push({
                  pathname: '/qr-scanner',
                  params: { mode: 'PICKUP', taskId: task._id },
                })
              }
              activeOpacity={0.88}
            >
              <QrCode
                size={18}
                color={task?.status === 'ARRIVED_AT_DONOR' ? '#FFFFFF' : COLORS.primary}
                style={{ marginRight: 8 }}
              />
              <Text
                style={
                  task?.status === 'ARRIVED_AT_DONOR'
                    ? styles.primaryActionText
                    : styles.secondaryActionText
                }
              >
                Scan Donor Pickup QR
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tertiaryActionBtn}
              onPress={() => router.push({ pathname: '/route-tracking', params: { taskId: task._id } })}
              activeOpacity={0.85}
            >
              <Map size={16} color={COLORS.primaryDark} style={{ marginRight: 6 }} />
              <Text style={styles.tertiaryActionText}>Pickup Navigation & Map</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.releaseBtn}
              onPress={handleReleaseMission}
              disabled={actionLoading}
              activeOpacity={0.7}
            >
              <Text style={styles.releaseText}>Release Mission</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 3. POST-PICKUP (PICKED_UP / IN_TRANSIT / ARRIVED_AT_NGO) */}
        {isAssignedToMe && isPostPickup && (
          <View style={styles.actionGroup}>
            <TouchableOpacity
              style={styles.primaryActionBtn}
              onPress={() =>
                router.push({ pathname: '/delivery-pass', params: { taskId: task._id } })
              }
              activeOpacity={0.88}
            >
              <QrCode size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.primaryActionText}>Open Your Delivery Pass</Text>
            </TouchableOpacity>

            {task?.status === 'PICKED_UP' && (
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={() =>
                  handleTransition(
                    volunteerService.startDelivery,
                    'Start Delivery?',
                    'Confirm you are on the way to the NGO.'
                  )
                }
                disabled={actionLoading}
                activeOpacity={0.88}
              >
                <Truck size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
                <Text style={styles.secondaryActionText}>Start Delivery to NGO</Text>
              </TouchableOpacity>
            )}

            {task?.status === 'IN_TRANSIT' && (
              <TouchableOpacity
                style={[styles.secondaryActionBtn, { borderColor: '#7C3AED' }]}
                onPress={() =>
                  handleTransition(
                    volunteerService.arriveAtNgo,
                    'Arrived at NGO?',
                    'Confirm you have arrived at the NGO destination.'
                  )
                }
                disabled={actionLoading}
                activeOpacity={0.88}
              >
                <CheckCircle2 size={18} color="#7C3AED" style={{ marginRight: 8 }} />
                <Text style={[styles.secondaryActionText, { color: '#7C3AED' }]}>
                  Arrived at NGO
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.tertiaryActionBtn}
              onPress={() => router.push({ pathname: '/route-tracking', params: { taskId: task._id } })}
              activeOpacity={0.85}
            >
              <Map size={16} color={COLORS.primaryDark} style={{ marginRight: 6 }} />
              <Text style={styles.tertiaryActionText}>Live Delivery Tracking</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 4. DELIVERED → Delivery Completed Notice + Receipt */}
        {isDelivered && (
          <View style={styles.actionGroup}>
            <View style={styles.deliveredNotice}>
              <CheckCircle2 size={24} color={COLORS.primary} style={{ marginRight: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.deliveredNoticeTitle}>Delivery Completed</Text>
                <Text style={styles.deliveredNoticeText}>
                  Food was verified by NGO and delivered on{' '}
                  {new Date(task?.deliveredAt || task?.deliveredTime || Date.now()).toLocaleDateString()}.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() =>
                router.push({ pathname: '/delivery-confirmed', params: { taskId: task._id } })
              }
              activeOpacity={0.88}
            >
              <ShieldCheck size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.secondaryActionText}>View Delivery Receipt</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 5. CANCELLED → Mission Cancelled Notice */}
        {isCancelled && (
          <View style={styles.cancelledNotice}>
            <AlertCircle size={22} color="#DC2626" style={{ marginRight: 8 }} />
            <Text style={styles.cancelledNoticeText}>
              This food rescue mission has been cancelled.
            </Text>
          </View>
        )}

        {/* 6. Claimed by Another Volunteer → Redirect action */}
        {isClaimedByOther && (
          <TouchableOpacity
            style={styles.claimBtn}
            onPress={() => router.push('/(tabs)/donations')}
            activeOpacity={0.88}
          >
            <Compass size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={styles.claimBtnText}>Find Available Missions</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* QR Mission Pass Modal */}
      <Modal visible={isPassModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.qrSheet}>
            <View style={styles.qrSheetHeader}>
              <View>
                <Text style={styles.qrPassTitle}>
                  {qrData?.purpose === 'PICKUP' ? 'Donor Pickup Pass' : 'NGO Delivery Pass'}
                </Text>
                <Text style={styles.qrPassSub}>
                  {qrData?.purpose === 'PICKUP'
                    ? 'Show this to the food donor upon arrival'
                    : 'Show this to the NGO to verify delivery'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setIsPassModalOpen(false)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.qrContainer}>
              {qrData?.qrPayload ? (
                <View style={styles.qrBox}>
                  <QRCode
                    value={qrData.qrPayload}
                    size={200}
                    color={COLORS.textPrimary}
                    backgroundColor="#FFFFFF"
                  />
                </View>
              ) : (
                <ActivityIndicator size="large" color={COLORS.primary} />
              )}

              <View style={styles.qrMetaBlock}>
                <Text style={styles.qrMetaFood}>{donation.title}</Text>
                <Text style={styles.qrMetaParties}>
                  {qrData?.purpose === 'PICKUP' ? `Donor: ${donorName}` : `NGO: ${ngoName}`}
                </Text>
                <View style={styles.qrStatusPill}>
                  <Sparkles size={11} color={COLORS.primaryDark} style={{ marginRight: 4 }} />
                  <Text style={styles.qrStatusText}>
                    {qrData?.purpose === 'PICKUP' ? 'Awaiting Donor Scan' : 'Awaiting NGO Scan'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity style={styles.refreshQrBtn} onPress={loadMissionPass}>
                <RefreshCw size={14} color={COLORS.primaryDark} style={{ marginRight: 6 }} />
                <Text style={styles.refreshQrText}>Refresh Pass</Text>
              </TouchableOpacity>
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
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#172033',
  },
  scrollContent: {
    padding: SPACING.md,
    paddingBottom: 40,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 12,
  },
  errorContentBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  errorIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#172033',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorSub: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  errorCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#15803D',
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 24,
    width: '100%',
    ...SHADOWS.sm,
  },
  errorCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  backLinkBtn: {
    marginTop: 16,
    paddingVertical: 8,
  },
  backLinkText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  claimedNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  claimedNoticeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
  },
  claimedNoticeSub: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 1,
  },
  imageCard: {
    height: 190,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    marginBottom: SPACING.md,
    position: 'relative',
    ...SHADOWS.md,
  },
  foodImg: {
    width: '100%',
    height: '100%',
  },
  imageOverlayBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(20, 83, 45, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  imageBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172033',
    marginBottom: 6,
  },
  cardHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#172033',
  },
  cardDesc: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 10,
  },
  foodMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  expiryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 8,
    borderRadius: 10,
    marginTop: 10,
  },
  expiryText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#D97706',
  },
  partyName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#172033',
    marginBottom: 2,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  addressText: {
    flex: 1,
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  instructionsBox: {
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  instructionsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 2,
  },
  instructionsText: {
    fontSize: 12,
    color: '#172033',
  },
  partyActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  callBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
    paddingVertical: 10,
    borderRadius: 12,
  },
  callBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#15803D',
  },
  navBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#15803D',
    paddingVertical: 10,
    borderRadius: 12,
  },
  navBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: '#15803D',
  },
  stepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  stepLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  stepLabelActive: {
    color: '#172033',
    fontWeight: '800',
  },
  stepTime: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  claimBtn: {
    backgroundColor: '#15803D',
    borderRadius: 24,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 20,
    ...SHADOWS.md,
  },
  claimBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  actionGroup: {
    marginTop: 6,
    marginBottom: 20,
    gap: 10,
  },
  primaryActionBtn: {
    backgroundColor: '#15803D',
    borderRadius: 24,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.md,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryActionBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#15803D',
    borderRadius: 24,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: '#15803D',
    fontSize: 15,
    fontWeight: '800',
  },
  tertiaryActionBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tertiaryActionText: {
    color: '#172033',
    fontSize: 14,
    fontWeight: '700',
  },
  releaseBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  releaseText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '700',
  },
  deliveredNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 18,
    padding: 16,
    marginTop: 6,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  deliveredNoticeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#14532D',
  },
  deliveredNoticeText: {
    fontSize: 12.5,
    color: '#15803D',
    marginTop: 2,
  },
  cancelledNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: 18,
    padding: 16,
    marginTop: 6,
    marginBottom: 20,
  },
  cancelledNoticeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  qrSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.lg,
    maxHeight: '88%',
  },
  qrSheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  qrPassTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172033',
  },
  qrPassSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  qrContainer: {
    alignItems: 'center',
    width: '100%',
  },
  qrBox: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    ...SHADOWS.md,
    marginBottom: 14,
  },
  qrMetaBlock: {
    alignItems: 'center',
    marginVertical: 6,
  },
  qrMetaFood: {
    fontSize: 16,
    fontWeight: '800',
    color: '#172033',
  },
  qrMetaParties: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  qrStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    marginTop: 6,
  },
  qrStatusText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '800',
  },
  refreshQrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    marginTop: 10,
  },
  refreshQrText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
});
