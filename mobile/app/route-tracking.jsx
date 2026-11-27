import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
  ActivityIndicator,
  Alert,
  Dimensions,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  MapPin,
  Navigation,
  CheckCircle2,
  Clock,
  Truck,
  Phone,
  QrCode,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Building,
  ArrowRight,
  AlertCircle,
} from 'lucide-react-native';
import Svg, {
  Path,
  Circle,
  Rect,
  G,
  Line,
  Defs,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import * as Location from 'expo-location';
import { volunteerService } from '../services/volunteerService';
import { useAuth } from '../context/AuthContext';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MAP_HEIGHT = 280;

// ─── Status helpers ─────────────────────────────────────────────────────────

const ACTIVE_STATUSES = ['ACCEPTED', 'EN_ROUTE_TO_DONOR', 'ARRIVED_AT_DONOR', 'PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'];

const STATUS_LABEL = {
  ACCEPTED:           'Mission Accepted',
  EN_ROUTE_TO_DONOR:  'En Route to Donor',
  ARRIVED_AT_DONOR:   'Arrived at Donor',
  PICKED_UP:          'Food Picked Up ✓',
  IN_TRANSIT:         'In Transit to NGO',
  ARRIVED_AT_NGO:     'Arrived at NGO',
  DELIVERED:          'Delivery Complete ✓',
  CANCELLED:          'Cancelled',
};

const STATUS_COLOR = {
  ACCEPTED:           '#D97706',
  EN_ROUTE_TO_DONOR:  '#2563EB',
  ARRIVED_AT_DONOR:   '#7C3AED',
  PICKED_UP:          COLORS.primary,
  IN_TRANSIT:         '#2563EB',
  ARRIVED_AT_NGO:     '#7C3AED',
  DELIVERED:          COLORS.primary,
  CANCELLED:          '#DC2626',
};

// Haversine distance in km
function getDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function formatDistance(km) {
  if (km === null || km === undefined) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km} km`;
}

export default function RouteTrackingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const params = useLocalSearchParams();

  const [activeTask, setActiveTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const locationIntervalRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pulsing animation for volunteer marker
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.3, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const fetchTask = useCallback(async () => {
    try {
      let task = null;
      const tid = Array.isArray(params?.taskId) ? params.taskId[0] : params?.taskId;
      if (tid && tid !== 'undefined') {
        const res = await volunteerService.getTaskDetails(tid);
        task = res?.task;
      } else {
        const res = await volunteerService.getMyTasks();
        const active = (res?.tasks || []).filter((t) => ACTIVE_STATUSES.includes(t.status));
        task = active[0] || null;
      }
      setActiveTask(task);
    } catch (err) {
      console.warn('[RouteTracking] fetchTask error:', err.message);
    } finally {
      setLoading(false);
    }
  }, [params?.taskId]);

  // Request GPS permission and start live tracking
  const startLocationTracking = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }
      setPermissionGranted(true);

      const sendLocation = async () => {
        try {
          const loc = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (!loc?.coords) return;
          const coords = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            speed: loc.coords.speed || 0,
            heading: loc.coords.heading || 0,
          };
          setUserLocation(coords);
          setLastUpdated(new Date());

          // Send to backend if task is active
          if (activeTask?._id && ACTIVE_STATUSES.includes(activeTask.status)) {
            volunteerService.updateLocation(activeTask._id, coords).catch(() => {});
          }
        } catch (e) {}
      };

      await sendLocation();

      // Poll every 15 seconds
      locationIntervalRef.current = setInterval(sendLocation, 15000);
    } catch (err) {
      console.warn('[RouteTracking] GPS error:', err.message);
    }
  }, [activeTask?._id, activeTask?.status]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  useEffect(() => {
    if (!loading) {
      startLocationTracking();
    }
    return () => {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
    };
  }, [loading]);

  // ─── Computed coordinates ───────────────────────────────────────────────────
  const donorCoords = activeTask?.donation?.location?.coordinates; // [lng, lat]
  const donorLat = donorCoords ? donorCoords[1] : 23.0225;
  const donorLng = donorCoords ? donorCoords[0] : 72.5714;

  // NGO coordinates from request.recipient or pickupCoordinates
  const ngoLat = 23.035;
  const ngoLng = 72.585;

  const currentLat = userLocation?.latitude || donorLat;
  const currentLng = userLocation?.longitude || donorLng;

  // Determine target based on status
  const isPostPickup = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(activeTask?.status);
  const targetLat = isPostPickup ? ngoLat : donorLat;
  const targetLng = isPostPickup ? ngoLng : donorLng;

  const distanceKm = getDistanceKm(currentLat, currentLng, targetLat, targetLng);
  const etaMinutes = distanceKm !== null ? Math.max(2, Math.round((distanceKm / 20) * 60)) : null;

  const donorPhone = activeTask?.donorContact?.phone || activeTask?.donation?.donor?.phone || '';
  const ngoPhone = activeTask?.recipientContact?.phone || activeTask?.request?.recipient?.phone || '';

  // ─── Open external navigation ───────────────────────────────────────────────
  const openExternalMaps = () => {
    const url = Platform.select({
      ios: `maps://app?saddr=${currentLat},${currentLng}&daddr=${targetLat},${targetLng}`,
      android: `google.navigation:q=${targetLat},${targetLng}&mode=d`,
      default: `https://www.google.com/maps/dir/?api=1&origin=${currentLat},${currentLng}&destination=${targetLat},${targetLng}&travelmode=driving`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&origin=${currentLat},${currentLng}&destination=${targetLat},${targetLng}&travelmode=driving`
      );
    });
  };

  const callPhone = (phone) => {
    if (!phone) {
      Alert.alert('No contact number', 'Contact number not available for this party.');
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() => {});
  };

  // ─── Status transition handler ──────────────────────────────────────────────
  const handleStatusTransition = async (action, confirmTitle, confirmMsg) => {
    if (actionLoading || !activeTask?._id) return;

    Alert.alert(confirmTitle, confirmMsg, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            setActionLoading(true);
            let res;
            switch (action) {
              case 'start-pickup-route':
                res = await volunteerService.startPickupRoute(activeTask._id);
                break;
              case 'arrive-donor':
                res = await volunteerService.arriveAtDonor(activeTask._id);
                break;
              case 'start-delivery':
                res = await volunteerService.startDelivery(activeTask._id);
                break;
              case 'arrive-ngo':
                res = await volunteerService.arriveAtNgo(activeTask._id);
                break;
              default:
                return;
            }
            if (res?.task) {
              setActiveTask(res.task);
            }
          } catch (err) {
            Alert.alert('Error', err.message || 'Could not update status.');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  // ─── SVG mini-map canvas ────────────────────────────────────────────────────
  const renderMiniMap = () => {
    const W = SCREEN_WIDTH - 32;
    const H = MAP_HEIGHT;
    const pad = 36;

    // Normalize coordinates to canvas
    const lats = [donorLat, ngoLat, currentLat].filter(Boolean);
    const lngs = [donorLng, ngoLng, currentLng].filter(Boolean);
    const minLat = Math.min(...lats) - 0.005;
    const maxLat = Math.max(...lats) + 0.005;
    const minLng = Math.min(...lngs) - 0.005;
    const maxLng = Math.max(...lngs) + 0.005;

    const toX = (lng) => pad + ((lng - minLng) / (maxLng - minLng || 1)) * (W - 2 * pad);
    const toY = (lat) => H - pad - ((lat - minLat) / (maxLat - minLat || 1)) * (H - 2 * pad);

    const dx = toX(donorLng);
    const dy = toY(donorLat);
    const nx = toX(ngoLng);
    const ny = toY(ngoLat);
    const cx = toX(currentLng);
    const cy = toY(currentLat);

    return (
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E8F5E9" />
            <Stop offset="1" stopColor="#F0FDF4" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} rx={16} fill="url(#bg)" />

        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((f, i) => (
          <Line
            key={i}
            x1={pad}
            y1={H * f}
            x2={W - pad}
            y2={H * f}
            stroke="#D1FAE5"
            strokeWidth={1}
          />
        ))}

        {/* Route dashes */}
        <Path
          d={`M ${dx} ${dy} Q ${(dx + cx) / 2} ${Math.min(dy, cy) - 30} ${cx} ${cy}`}
          stroke={COLORS.primary}
          strokeWidth={2.5}
          strokeDasharray="6,5"
          fill="none"
        />
        <Path
          d={`M ${cx} ${cy} Q ${(cx + nx) / 2} ${Math.min(cy, ny) - 30} ${nx} ${ny}`}
          stroke="#2563EB"
          strokeWidth={2.5}
          strokeDasharray="6,5"
          fill="none"
        />

        {/* Donor pin */}
        <Circle cx={dx} cy={dy} r={9} fill="#15803D" />
        <Circle cx={dx} cy={dy} r={4} fill="#FFFFFF" />

        {/* NGO pin */}
        <Circle cx={nx} cy={ny} r={9} fill="#2563EB" />
        <Circle cx={nx} cy={ny} r={4} fill="#FFFFFF" />

        {/* Volunteer (current position) */}
        <Animated.View
          style={{ position: 'absolute', left: cx - 10, top: cy - 10 }}
          // Note: Animated.View doesn't work inside SVG, we use Circle
        />
        <Circle cx={cx} cy={cy} r={12} fill="rgba(21,128,61,0.2)" />
        <Circle cx={cx} cy={cy} r={7} fill={COLORS.primaryDark} />
        <Circle cx={cx} cy={cy} r={3} fill="#FFFFFF" />
      </Svg>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading route data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!activeTask) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <ArrowLeft size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Live Route</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.centerBox}>
          <AlertCircle size={40} color={COLORS.textMuted} />
          <Text style={styles.noTaskText}>No active mission found.</Text>
          <TouchableOpacity style={styles.goBackBtn} onPress={() => router.replace('/(tabs)/activity')}>
            <Text style={styles.goBackText}>View My Tasks</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const donation = activeTask.donation || {};
  const request = activeTask.request || {};
  const donorName = donation.donor?.organizationName || donation.donor?.name || activeTask.donorContact?.name || 'Donor';
  const ngoName = request.recipient?.organizationName || request.recipient?.name || activeTask.recipientContact?.name || 'NGO';
  const statusLabel = STATUS_LABEL[activeTask.status] || activeTask.status;
  const statusColor = STATUS_COLOR[activeTask.status] || COLORS.primary;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <ArrowLeft size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleBox}>
          <Text style={styles.headerTitle}>Live Route</Text>
          <Text style={styles.headerSubtitle}>{statusLabel}</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => { setLoading(true); fetchTask(); }}
          activeOpacity={0.7}
        >
          <RefreshCw size={18} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '18', borderColor: statusColor + '50' }]}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
        </View>

        {/* Mini Map */}
        <View style={styles.mapCard}>
          {renderMiniMap()}

          {/* Map Legend */}
          <View style={styles.mapLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
              <Text style={styles.legendText}>Donor</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primaryDark }]} />
              <Text style={styles.legendText}>You</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
              <Text style={styles.legendText}>NGO</Text>
            </View>
          </View>

          {/* GPS Permission Warning */}
          {permissionDenied && (
            <View style={styles.gpsWarning}>
              <AlertCircle size={14} color="#D97706" style={{ marginRight: 5 }} />
              <Text style={styles.gpsWarningText}>GPS unavailable — enable location for live tracking.</Text>
            </View>
          )}

          {/* Last Updated */}
          {lastUpdated && (
            <Text style={styles.lastUpdatedText}>
              Location updated at {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          )}
        </View>

        {/* Distance & ETA card */}
        <View style={styles.etaCard}>
          <View style={styles.etaItem}>
            <MapPin size={18} color={COLORS.primary} />
            <View style={styles.etaTextBox}>
              <Text style={styles.etaValue}>{formatDistance(distanceKm)}</Text>
              <Text style={styles.etaLabel}>Distance</Text>
            </View>
          </View>
          <View style={styles.etaDivider} />
          <View style={styles.etaItem}>
            <Clock size={18} color={COLORS.primary} />
            <View style={styles.etaTextBox}>
              <Text style={styles.etaValue}>{etaMinutes !== null ? `~${etaMinutes} min` : '—'}</Text>
              <Text style={styles.etaLabel}>ETA</Text>
            </View>
          </View>
          <View style={styles.etaDivider} />
          <TouchableOpacity style={styles.etaItem} onPress={openExternalMaps}>
            <Navigation size={18} color="#2563EB" />
            <View style={styles.etaTextBox}>
              <Text style={[styles.etaValue, { color: '#2563EB' }]}>Navigate</Text>
              <Text style={styles.etaLabel}>Google Maps</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Donor Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoCardHeader}>
            <Building size={16} color={COLORS.primary} style={{ marginRight: 6 }} />
            <Text style={styles.infoCardTitle}>Pickup — Donor</Text>
          </View>
          <Text style={styles.infoName}>{donorName}</Text>
          <View style={styles.infoAddressRow}>
            <MapPin size={13} color={COLORS.textMuted} style={{ marginRight: 5, marginTop: 1 }} />
            <Text style={styles.infoAddress}>{activeTask.pickupAddress || 'Pickup address on file'}</Text>
          </View>
          <TouchableOpacity style={styles.callBtn} onPress={() => callPhone(donorPhone)}>
            <Phone size={14} color={COLORS.primaryDark} style={{ marginRight: 5 }} />
            <Text style={styles.callBtnText}>Call Donor</Text>
          </TouchableOpacity>
        </View>

        {/* NGO Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoCardHeader}>
            <Building size={16} color="#2563EB" style={{ marginRight: 6 }} />
            <Text style={[styles.infoCardTitle, { color: '#2563EB' }]}>Destination — NGO</Text>
          </View>
          <Text style={styles.infoName}>{ngoName}</Text>
          <View style={styles.infoAddressRow}>
            <MapPin size={13} color={COLORS.textMuted} style={{ marginRight: 5, marginTop: 1 }} />
            <Text style={styles.infoAddress}>{activeTask.deliveryAddress || 'Delivery address on file'}</Text>
          </View>
          <TouchableOpacity style={styles.callBtn} onPress={() => callPhone(ngoPhone)}>
            <Phone size={14} color="#2563EB" style={{ marginRight: 5 }} />
            <Text style={[styles.callBtnText, { color: '#2563EB' }]}>Call NGO</Text>
          </TouchableOpacity>
        </View>

        {/* ─── Action Buttons Based on Status ─────────────────────────────── */}

        {/* ACCEPTED → Start Pickup Route */}
        {activeTask.status === 'ACCEPTED' && (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => handleStatusTransition('start-pickup-route', 'Start Pickup Route?', 'Begin navigation to the donor pickup location?')}
            disabled={actionLoading}
            activeOpacity={0.88}
          >
            {actionLoading ? <ActivityIndicator color="#fff" /> : (
              <>
                <Navigation size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.primaryBtnText}>Start Pickup Route</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* EN_ROUTE_TO_DONOR → I've Arrived at Donor */}
        {activeTask.status === 'EN_ROUTE_TO_DONOR' && (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: '#7C3AED' }]}
            onPress={() => handleStatusTransition('arrive-donor', "Arrived at Donor?", "Confirm you have arrived at the donor's location?")}
            disabled={actionLoading}
            activeOpacity={0.88}
          >
            {actionLoading ? <ActivityIndicator color="#fff" /> : (
              <>
                <CheckCircle2 size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.primaryBtnText}>I've Arrived at Donor</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* ARRIVED_AT_DONOR → Show QR for Donor to Scan */}
        {activeTask.status === 'ARRIVED_AT_DONOR' && (
          <View style={styles.actionGroup}>
            <View style={styles.infoNotice}>
              <ShieldCheck size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.infoNoticeText}>
                Ask the donor to scan your Pickup Pass QR to verify food collection.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.qrBtn}
              onPress={() => router.push({ pathname: '/task/[id]', params: { id: activeTask._id } })}
              activeOpacity={0.88}
            >
              <QrCode size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.qrBtnText}>Show Pickup Pass QR</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* PICKED_UP → Start Delivery Route */}
        {activeTask.status === 'PICKED_UP' && (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => handleStatusTransition('start-delivery', 'Start Delivery?', 'Begin delivery route to the recipient NGO?')}
            disabled={actionLoading}
            activeOpacity={0.88}
          >
            {actionLoading ? <ActivityIndicator color="#fff" /> : (
              <>
                <Truck size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.primaryBtnText}>Start Delivery to NGO</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* IN_TRANSIT → I've Arrived at NGO */}
        {activeTask.status === 'IN_TRANSIT' && (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: '#7C3AED' }]}
            onPress={() => handleStatusTransition('arrive-ngo', "Arrived at NGO?", "Confirm you have arrived at the NGO destination?")}
            disabled={actionLoading}
            activeOpacity={0.88}
          >
            {actionLoading ? <ActivityIndicator color="#fff" /> : (
              <>
                <CheckCircle2 size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.primaryBtnText}>I've Arrived at NGO</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* ARRIVED_AT_NGO → Show Delivery QR */}
        {activeTask.status === 'ARRIVED_AT_NGO' && (
          <View style={styles.actionGroup}>
            <View style={[styles.infoNotice, { borderColor: '#2563EB33', backgroundColor: '#EFF6FF' }]}>
              <ShieldCheck size={18} color="#2563EB" style={{ marginRight: 8 }} />
              <Text style={[styles.infoNoticeText, { color: '#1E40AF' }]}>
                Ask the NGO to scan your Delivery Pass QR to complete verification.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.qrBtn, { borderColor: '#2563EB50' }]}
              onPress={() => router.push({ pathname: '/task/[id]', params: { id: activeTask._id } })}
              activeOpacity={0.88}
            >
              <QrCode size={18} color="#2563EB" style={{ marginRight: 8 }} />
              <Text style={[styles.qrBtnText, { color: '#2563EB' }]}>Show Delivery Pass QR</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* DELIVERED → Mission Complete */}
        {activeTask.status === 'DELIVERED' && (
          <View style={styles.deliveredBanner}>
            <CheckCircle2 size={24} color={COLORS.primary} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveredTitle}>Mission Complete!</Text>
              <Text style={styles.deliveredSub}>Food safely delivered and verified.</Text>
            </View>
          </View>
        )}

        {/* Mission Details link */}
        <TouchableOpacity
          style={styles.detailsLink}
          onPress={() => router.push({ pathname: '/task/[id]', params: { id: activeTask._id } })}
          activeOpacity={0.7}
        >
          <Text style={styles.detailsLinkText}>View Mission Details</Text>
          <ArrowRight size={15} color={COLORS.primary} />
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitleBox: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  headerSubtitle: { fontSize: 11.5, color: COLORS.textSecondary, fontWeight: '600', marginTop: 1 },
  refreshBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#DCFCE7',
    alignItems: 'center', justifyContent: 'center',
  },
  scroll: { padding: SPACING.md, paddingBottom: 32 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, color: COLORS.textSecondary, fontSize: 14 },
  noTaskText: { marginTop: 10, color: COLORS.textSecondary, fontSize: 14, textAlign: 'center' },
  goBackBtn: {
    marginTop: 16, backgroundColor: COLORS.primary,
    paddingHorizontal: 24, paddingVertical: 10, borderRadius: RADIUS.full,
  },
  goBackText: { color: '#FFF', fontWeight: '700', fontSize: 14 },

  statusBadge: {
    flexDirection: 'row', alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: RADIUS.full, borderWidth: 1,
    marginBottom: 14,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 7 },
  statusLabel: { fontSize: 13, fontWeight: '800' },

  mapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: 12,
    marginBottom: 14,
    ...SHADOWS.sm,
    overflow: 'hidden',
  },
  mapLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
    gap: 16,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  legendText: { fontSize: 11.5, color: COLORS.textSecondary, fontWeight: '600' },
  gpsWarning: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FEF3C7', borderRadius: 8,
    padding: 8, marginTop: 8,
  },
  gpsWarningText: { fontSize: 11.5, color: '#92400E', flex: 1 },
  lastUpdatedText: { fontSize: 10.5, color: COLORS.textMuted, textAlign: 'center', marginTop: 6 },

  etaCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: 14,
    ...SHADOWS.sm,
    justifyContent: 'space-around',
  },
  etaItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  etaTextBox: { marginLeft: 7 },
  etaValue: { fontSize: 14.5, fontWeight: '800', color: COLORS.textPrimary },
  etaLabel: { fontSize: 10.5, color: COLORS.textMuted, fontWeight: '600' },
  etaDivider: { width: 1, backgroundColor: '#E2E8F0', marginVertical: 4 },

  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: 10,
    ...SHADOWS.sm,
  },
  infoCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  infoCardTitle: { fontSize: 11.5, fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoName: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  infoAddressRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  infoAddress: { fontSize: 12.5, color: COLORS.textSecondary, flex: 1, lineHeight: 18 },
  callBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  callBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primaryDark },

  actionGroup: { marginTop: 8, marginBottom: 8 },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 14,
    marginBottom: 10,
    ...SHADOWS.md,
  },
  primaryBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },

  infoNotice: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1, borderColor: '#BBF7D0',
    marginBottom: 10,
  },
  infoNoticeText: { flex: 1, fontSize: 13, color: COLORS.primaryDark, lineHeight: 18 },

  qrBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    borderWidth: 1.5, borderColor: COLORS.primary + '50',
    marginBottom: 10,
  },
  qrBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },

  deliveredBanner: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: 10,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  deliveredTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primaryDark },
  deliveredSub: { fontSize: 12, color: COLORS.primary, marginTop: 1 },

  detailsLink: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  detailsLinkText: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary, marginRight: 4 },
});
