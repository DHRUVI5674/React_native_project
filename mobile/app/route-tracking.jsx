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
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  RefreshCw,
  ShieldCheck,
  Building,
  ArrowRight,
  AlertCircle,
  Pause,
  Play,
  User,
  Settings,
} from 'lucide-react-native';
import Svg, {
  Path,
  Circle,
  Rect,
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
const MAP_HEIGHT = 260;

const ACTIVE_STATUSES = [
  'ACCEPTED',
  'EN_ROUTE_TO_DONOR',
  'ARRIVED_AT_DONOR',
  'PICKED_UP',
  'IN_TRANSIT',
  'ARRIVED_AT_NGO',
];

const STATUS_LABEL = {
  ACCEPTED: 'Mission Accepted',
  EN_ROUTE_TO_DONOR: 'En Route to Donor',
  ARRIVED_AT_DONOR: 'Arrived at Pickup',
  PICKED_UP: 'Food Picked Up ✓',
  IN_TRANSIT: 'In Transit to NGO',
  ARRIVED_AT_NGO: 'Arrived at NGO',
  DELIVERED: 'Delivery Complete ✓',
  CANCELLED: 'Cancelled',
};

const STATUS_COLOR = {
  ACCEPTED: '#D97706',
  EN_ROUTE_TO_DONOR: '#2563EB',
  ARRIVED_AT_DONOR: '#7C3AED',
  PICKED_UP: COLORS.primary,
  IN_TRANSIT: '#2563EB',
  ARRIVED_AT_NGO: '#7C3AED',
  DELIVERED: COLORS.primary,
  CANCELLED: '#DC2626',
};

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
  const { user } = useAuth();
  const params = useLocalSearchParams();

  const isVolunteer = user?.role === 'volunteer';
  const isNgo = user?.role === 'recipient';

  const [activeTask, setActiveTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // GPS & tracking state
  const [userLocation, setUserLocation] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [gpsDisabled, setGpsDisabled] = useState(false);
  const [trackingPaused, setTrackingPaused] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [isStale, setIsStale] = useState(false);
  const [remoteLocInfo, setRemoteLocInfo] = useState(null);

  const activeTaskRef = useRef(null);
  const trackingPausedRef = useRef(false);
  const locationIntervalRef = useRef(null);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    activeTaskRef.current = activeTask;
  }, [activeTask]);

  useEffect(() => {
    trackingPausedRef.current = trackingPaused;
  }, [trackingPaused]);

  const fetchTask = useCallback(async () => {
    try {
      let task = null;
      const tid = Array.isArray(params?.taskId) ? params.taskId[0] : params?.taskId;
      if (tid && tid !== 'undefined') {
        const res = await volunteerService.getTaskDetails(tid);
        task = res?.task || null;
      } else if (isVolunteer) {
        const res = await volunteerService.getMyTasks();
        const active = (res?.tasks || []).filter((t) => ACTIVE_STATUSES.includes(t.status));
        task = active[0] || null;
      }
      setActiveTask(task);
      activeTaskRef.current = task;
    } catch (err) {
      console.warn('[RouteTracking] fetchTask error:', err.message);
    } finally {
      setLoading(false);
    }
  }, [params?.taskId, isVolunteer]);

  // Volunteer: capture & send real GPS coordinates
  const sendVolunteerLocation = useCallback(async () => {
    const task = activeTaskRef.current;
    if (!task?._id || !ACTIVE_STATUSES.includes(task.status)) return;
    if (trackingPausedRef.current) return;

    try {
      const servicesOn = await Location.hasServicesEnabledAsync();
      if (!servicesOn) {
        setGpsDisabled(true);
        return;
      }
      setGpsDisabled(false);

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
      setIsStale(false);

      await volunteerService.updateLocation(task._id, coords);
    } catch (e) {
      console.warn('[RouteTracking] GPS send error:', e.message);
    }
  }, []);

  const startVolunteerTracking = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }
      setPermissionDenied(false);
      await sendVolunteerLocation();

      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
      locationIntervalRef.current = setInterval(sendVolunteerLocation, 12000);
    } catch (err) {
      console.warn('[RouteTracking] startTracking error:', err.message);
    }
  }, [sendVolunteerLocation]);

  // NGO / Donor: poll volunteer's live location from backend
  const pollRemoteLocation = useCallback(async () => {
    const task = activeTaskRef.current;
    if (!task?._id) return;
    try {
      const res = await volunteerService.getLocation(task._id);
      setRemoteLocInfo(res);
      if (res?.location?.latitude && res?.location?.longitude) {
        setUserLocation({
          latitude: res.location.latitude,
          longitude: res.location.longitude,
        });
        setLastUpdated(res.location.updatedAt ? new Date(res.location.updatedAt) : null);
        setIsStale(Boolean(res.isStale));
      }
      if (res?.status && res.status !== task.status) {
        fetchTask();
      }
    } catch (_) {}
  }, [fetchTask]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  // Start appropriate tracking/polling once task is loaded
  useEffect(() => {
    if (loading || !activeTask) return;

    const isStillActive = ACTIVE_STATUSES.includes(activeTask.status);
    if (!isStillActive) {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      return;
    }

    if (isVolunteer) {
      startVolunteerTracking();
    } else {
      pollRemoteLocation();
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(pollRemoteLocation, 10000);
    }

    return () => {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [loading, activeTask?._id, activeTask?.status, isVolunteer, startVolunteerTracking, pollRemoteLocation]);

  // Handle app backgrounding and reopening
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        fetchTask();
        if (isVolunteer && !trackingPausedRef.current) {
          sendVolunteerLocation();
        } else if (!isVolunteer) {
          pollRemoteLocation();
        }
      }
    });
    return () => sub.remove();
  }, [fetchTask, isVolunteer, sendVolunteerLocation, pollRemoteLocation]);

  // Stale location detector
  useEffect(() => {
    const timer = setInterval(() => {
      if (lastUpdated && Date.now() - lastUpdated.getTime() > 90 * 1000) {
        setIsStale(true);
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [lastUpdated]);

  // ─── Coordinates ──────────────────────────────────────────────────────────
  const donorCoords = activeTask?.pickupCoordinates || activeTask?.donation?.location?.coordinates;
  const donorLat = Array.isArray(donorCoords) && donorCoords[1] ? donorCoords[1] : null;
  const donorLng = Array.isArray(donorCoords) && donorCoords[0] ? donorCoords[0] : null;

  const ngoCoords =
    activeTask?.deliveryCoordinates || activeTask?.request?.recipient?.location?.coordinates;
  const ngoLat =
    Array.isArray(ngoCoords) && ngoCoords[1] && ngoCoords[1] !== 0 ? ngoCoords[1] : null;
  const ngoLng =
    Array.isArray(ngoCoords) && ngoCoords[0] && ngoCoords[0] !== 0 ? ngoCoords[0] : null;

  const currentLat = userLocation?.latitude || null;
  const currentLng = userLocation?.longitude || null;

  const isPostPickup = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_NGO'].includes(activeTask?.status);
  const targetLat = isPostPickup ? ngoLat : donorLat;
  const targetLng = isPostPickup ? ngoLng : donorLng;

  const distanceKm =
    remoteLocInfo?.distanceKm ??
    (currentLat && currentLng && targetLat && targetLng
      ? getDistanceKm(currentLat, currentLng, targetLat, targetLng)
      : null);
  const etaMinutes =
    remoteLocInfo?.etaMinutes ??
    (distanceKm !== null ? Math.max(2, Math.round((distanceKm / 20) * 60)) : null);

  const donorPhone = activeTask?.donorContact?.phone || activeTask?.donation?.donor?.phone || '';
  const ngoPhone = activeTask?.recipientContact?.phone || activeTask?.request?.recipient?.phone || '';
  const volunteerPhone = activeTask?.volunteer?.phone || remoteLocInfo?.volunteer?.phone || '';

  const openExternalMaps = () => {
    const destQuery =
      targetLat && targetLng
        ? `${targetLat},${targetLng}`
        : encodeURIComponent(
            isPostPickup ? activeTask?.deliveryAddress || '' : activeTask?.pickupAddress || ''
          );
    if (!destQuery) {
      Alert.alert('Navigation', 'Destination address is not available.');
      return;
    }
    const url = Platform.select({
      ios: `maps://app?daddr=${destQuery}`,
      android: `google.navigation:q=${destQuery}&mode=d`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${destQuery}&travelmode=driving`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${destQuery}&travelmode=driving`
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

  const renderMiniMap = () => {
    const W = SCREEN_WIDTH - 32;
    const H = MAP_HEIGHT;
    const pad = 38;

    const dLat = donorLat || 23.0225;
    const dLng = donorLng || 72.5714;
    const nLat = ngoLat || dLat + 0.012;
    const nLng = ngoLng || dLng + 0.012;
    const cLat = currentLat || (isPostPickup ? dLat : dLat);
    const cLng = currentLng || (isPostPickup ? dLng : dLng);

    const lats = [dLat, nLat, cLat];
    const lngs = [dLng, nLng, cLng];
    const minLat = Math.min(...lats) - 0.004;
    const maxLat = Math.max(...lats) + 0.004;
    const minLng = Math.min(...lngs) - 0.004;
    const maxLng = Math.max(...lngs) + 0.004;

    const toX = (lng) => pad + ((lng - minLng) / (maxLng - minLng || 1)) * (W - 2 * pad);
    const toY = (lat) => H - pad - ((lat - minLat) / (maxLat - minLat || 1)) * (H - 2 * pad);

    const dx = toX(dLng);
    const dy = toY(dLat);
    const nx = toX(nLng);
    const ny = toY(nLat);
    const cx = toX(cLng);
    const cy = toY(cLat);

    return (
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E8F5E9" />
            <Stop offset="1" stopColor="#F0FDF4" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={W} height={H} rx={16} fill="url(#bg)" />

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

        {/* Marker connections */}
        <Path
          d={`M ${dx} ${dy} L ${nx} ${ny}`}
          stroke="#94A3B8"
          strokeWidth={2}
          strokeDasharray="6,5"
          fill="none"
        />

        {/* Donor pin */}
        <Circle cx={dx} cy={dy} r={9} fill="#15803D" />
        <Circle cx={dx} cy={dy} r={4} fill="#FFFFFF" />

        {/* NGO pin */}
        <Circle cx={nx} cy={ny} r={9} fill="#2563EB" />
        <Circle cx={nx} cy={ny} r={4} fill="#FFFFFF" />

        {/* Volunteer marker (only when real coords exist) */}
        {currentLat && currentLng && (
          <>
            <Circle cx={cx} cy={cy} r={14} fill="rgba(21,128,61,0.2)" />
            <Circle cx={cx} cy={cy} r={8} fill={COLORS.primaryDark} />
            <Circle cx={cx} cy={cy} r={3.5} fill="#FFFFFF" />
          </>
        )}
      </Svg>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading live tracking...</Text>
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
          <Text style={styles.headerTitle}>Live Tracking</Text>
          <View style={{ width: 38 }} />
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
  const volunteerName = activeTask.volunteer?.name || remoteLocInfo?.volunteer?.name || 'Assigned Volunteer';
  const statusLabel = STATUS_LABEL[activeTask.status] || activeTask.status;
  const statusColor = STATUS_COLOR[activeTask.status] || COLORS.primary;
  const isMissionActive = ACTIVE_STATUSES.includes(activeTask.status);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <ArrowLeft size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleBox}>
          <Text style={styles.headerTitle}>
            {isVolunteer ? 'Live Delivery Tracking' : 'Track Volunteer Live'}
          </Text>
          <Text style={styles.headerSubtitle}>{statusLabel}</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={() => {
            fetchTask();
            if (isVolunteer) sendVolunteerLocation();
            else pollRemoteLocation();
          }}
          activeOpacity={0.7}
        >
          <RefreshCw size={18} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Status & Tracking Pill */}
        <View style={styles.statusRow}>
          <View style={[styles.statusBadge, { backgroundColor: statusColor + '18', borderColor: statusColor + '50' }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
          </View>

          {isMissionActive && (
            <View
              style={[
                styles.trackingPill,
                {
                  backgroundColor:
                    trackingPaused || permissionDenied || gpsDisabled
                      ? '#FEF3C7'
                      : '#DCFCE7',
                },
              ]}
            >
              <Text
                style={[
                  styles.trackingPillText,
                  {
                    color:
                      trackingPaused || permissionDenied || gpsDisabled
                        ? '#92400E'
                        : COLORS.primaryDark,
                  },
                ]}
              >
                {trackingPaused
                  ? 'Tracking Paused'
                  : permissionDenied || gpsDisabled
                  ? 'GPS Off'
                  : isStale
                  ? 'Location Stale'
                  : 'Tracking Active'}
              </Text>
            </View>
          )}
        </View>

        {/* Map Card */}
        <View style={styles.mapCard}>
          {renderMiniMap()}

          <View style={styles.mapLegend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
              <Text style={styles.legendText}>Pickup (Donor)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: COLORS.primaryDark }]} />
              <Text style={styles.legendText}>{isVolunteer ? 'You' : 'Volunteer'}</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
              <Text style={styles.legendText}>Destination (NGO)</Text>
            </View>
          </View>

          {permissionDenied && isVolunteer && (
            <View style={styles.gpsWarning}>
              <AlertCircle size={14} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.gpsWarningText}>
                Location permission denied. Enable location access to share live progress.
              </Text>
              <TouchableOpacity onPress={() => Linking.openSettings()}>
                <Settings size={15} color="#92400E" />
              </TouchableOpacity>
            </View>
          )}

          {gpsDisabled && isVolunteer && (
            <View style={styles.gpsWarning}>
              <AlertCircle size={14} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.gpsWarningText}>
                Device GPS is turned off. Please enable Location Services.
              </Text>
            </View>
          )}

          {isStale && isMissionActive && (
            <View style={styles.gpsWarning}>
              <AlertCircle size={14} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.gpsWarningText}>
                Location update delayed — waiting for fresh GPS signal.
              </Text>
            </View>
          )}

          {lastUpdated ? (
            <Text style={styles.lastUpdatedText}>
              Last updated at {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </Text>
          ) : (
            <Text style={styles.lastUpdatedText}>
              {isVolunteer ? 'Acquiring GPS fix...' : 'Waiting for volunteer GPS update...'}
            </Text>
          )}

          {isVolunteer && isMissionActive && (
            <TouchableOpacity
              style={styles.pauseBtn}
              onPress={() => setTrackingPaused((p) => !p)}
            >
              {trackingPaused ? (
                <>
                  <Play size={14} color={COLORS.primary} style={{ marginRight: 5 }} />
                  <Text style={styles.pauseBtnText}>Resume Live Tracking</Text>
                </>
              ) : (
                <>
                  <Pause size={14} color={COLORS.textSecondary} style={{ marginRight: 5 }} />
                  <Text style={[styles.pauseBtnText, { color: COLORS.textSecondary }]}>
                    Pause Tracking
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Distance, ETA & External Navigation */}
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
              <Text style={styles.etaLabel}>Open Maps</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* For NGO/Donor: Volunteer Info Card */}
        {!isVolunteer && activeTask.volunteer && (
          <View style={styles.infoCard}>
            <View style={styles.infoCardHeader}>
              <User size={16} color={COLORS.primary} style={{ marginRight: 6 }} />
              <Text style={styles.infoCardTitle}>Assigned Volunteer</Text>
            </View>
            <Text style={styles.infoName}>{volunteerName}</Text>
            {volunteerPhone ? (
              <TouchableOpacity style={styles.callBtn} onPress={() => callPhone(volunteerPhone)}>
                <Phone size={14} color={COLORS.primaryDark} style={{ marginRight: 5 }} />
                <Text style={styles.callBtnText}>Call Volunteer</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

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

        {/* Volunteer-only Actions */}
        {isVolunteer && activeTask.status === 'ACCEPTED' && (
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

        {isVolunteer && activeTask.status === 'EN_ROUTE_TO_DONOR' && (
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: '#7C3AED' }]}
            onPress={() => handleStatusTransition('arrive-donor', 'Arrived at Pickup?', "Confirm you have arrived at the donor's location?")}
            disabled={actionLoading}
            activeOpacity={0.88}
          >
            {actionLoading ? <ActivityIndicator color="#fff" /> : (
              <>
                <CheckCircle2 size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.primaryBtnText}>Arrived at Pickup</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {isVolunteer && activeTask.status === 'ARRIVED_AT_DONOR' && (
          <View style={styles.actionGroup}>
            <View style={styles.infoNotice}>
              <ShieldCheck size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.infoNoticeText}>
                Ask the donor to show their Pickup QR, then scan it to verify food collection.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() =>
                router.push({ pathname: '/qr-scanner', params: { mode: 'PICKUP', taskId: activeTask._id } })
              }
              activeOpacity={0.88}
            >
              <QrCode size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.primaryBtnText}>Scan Donor Pickup QR</Text>
            </TouchableOpacity>
          </View>
        )}

        {isVolunteer && activeTask.status === 'PICKED_UP' && (
          <View style={styles.actionGroup}>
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
            <TouchableOpacity
              style={styles.qrBtn}
              onPress={() => router.push({ pathname: '/delivery-pass', params: { taskId: activeTask._id } })}
            >
              <QrCode size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.qrBtnText}>Open Your Delivery Pass</Text>
            </TouchableOpacity>
          </View>
        )}

        {isVolunteer && activeTask.status === 'IN_TRANSIT' && (
          <View style={styles.actionGroup}>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: '#7C3AED' }]}
              onPress={() => handleStatusTransition('arrive-ngo', 'Arrived at NGO?', 'Confirm you have arrived at the NGO destination?')}
              disabled={actionLoading}
              activeOpacity={0.88}
            >
              {actionLoading ? <ActivityIndicator color="#fff" /> : (
                <>
                  <CheckCircle2 size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.primaryBtnText}>Arrived at NGO</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.qrBtn}
              onPress={() => router.push({ pathname: '/delivery-pass', params: { taskId: activeTask._id } })}
            >
              <QrCode size={18} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.qrBtnText}>Open Your Delivery Pass</Text>
            </TouchableOpacity>
          </View>
        )}

        {isVolunteer && activeTask.status === 'ARRIVED_AT_NGO' && (
          <View style={styles.actionGroup}>
            <View style={[styles.infoNotice, { borderColor: '#2563EB33', backgroundColor: '#EFF6FF' }]}>
              <ShieldCheck size={18} color="#2563EB" style={{ marginRight: 8 }} />
              <Text style={[styles.infoNoticeText, { color: '#1E40AF' }]}>
                Show your Delivery Pass QR to the NGO representative to complete verification.
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.qrBtn, { borderColor: '#2563EB50' }]}
              onPress={() => router.push({ pathname: '/delivery-pass', params: { taskId: activeTask._id } })}
              activeOpacity={0.88}
            >
              <QrCode size={18} color="#2563EB" style={{ marginRight: 8 }} />
              <Text style={[styles.qrBtnText, { color: '#2563EB' }]}>Open Your Delivery Pass</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* NGO Action: Scan Volunteer Delivery Pass */}
        {isNgo && isPostPickup && (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() =>
              router.push({ pathname: '/qr-scanner', params: { mode: 'DELIVERY', taskId: activeTask._id } })
            }
            activeOpacity={0.88}
          >
            <QrCode size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
            <Text style={styles.primaryBtnText}>Scan Volunteer Delivery Pass</Text>
          </TouchableOpacity>
        )}

        {activeTask.status === 'DELIVERED' && (
          <View style={styles.deliveredBanner}>
            <CheckCircle2 size={24} color={COLORS.primary} style={{ marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.deliveredTitle}>Mission Complete!</Text>
              <Text style={styles.deliveredSub}>Food safely delivered and verified.</Text>
            </View>
          </View>
        )}

        {isVolunteer && (
          <TouchableOpacity
            style={styles.detailsLink}
            onPress={() => router.push({ pathname: '/task/[id]', params: { id: activeTask._id } })}
            activeOpacity={0.7}
          >
            <Text style={styles.detailsLinkText}>View Mission Details</Text>
            <ArrowRight size={15} color={COLORS.primary} />
          </TouchableOpacity>
        )}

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
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  headerSubtitle: { fontSize: 11.5, color: COLORS.textSecondary, fontWeight: '600', marginTop: 1 },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: SPACING.md, paddingBottom: 32 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, color: COLORS.textSecondary, fontSize: 14 },
  noTaskText: { marginTop: 10, color: COLORS.textSecondary, fontSize: 14, textAlign: 'center' },
  goBackBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  goBackText: { color: '#FFF', fontWeight: '700', fontSize: 14 },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 7 },
  statusLabel: { fontSize: 13, fontWeight: '800' },
  trackingPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  trackingPillText: {
    fontSize: 12,
    fontWeight: '800',
  },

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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  gpsWarningText: { fontSize: 11.5, color: '#92400E', flex: 1 },
  lastUpdatedText: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 8 },
  pauseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    paddingVertical: 6,
  },
  pauseBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },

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
  infoCardTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoName: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  infoAddressRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  infoAddress: { fontSize: 12.5, color: COLORS.textSecondary, flex: 1, lineHeight: 18 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  callBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primaryDark },

  actionGroup: { marginTop: 8, marginBottom: 8 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 14,
    marginBottom: 10,
    ...SHADOWS.md,
  },
  primaryBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },

  infoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginBottom: 10,
  },
  infoNoticeText: { flex: 1, fontSize: 13, color: COLORS.primaryDark, lineHeight: 18 },

  qrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.full,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    marginBottom: 10,
  },
  qrBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '800' },
  deliveredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    padding: 14,
    borderRadius: RADIUS.lg,
    marginBottom: 10,
  },
  deliveredTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primaryDark },
  deliveredSub: { fontSize: 12.5, color: COLORS.primary },
  detailsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  detailsLinkText: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary, marginRight: 5 },
});
