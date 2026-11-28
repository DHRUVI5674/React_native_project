import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  ShieldCheck,
  QrCode,
  Clock,
  Utensils,
  Building,
  Map,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Hash,
  Sparkles,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { volunteerService } from '../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';

export default function DeliveryPassScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const rawId = params?.taskId || params?.id;
  const taskId = Array.isArray(rawId) ? rawId[0] : rawId ? String(rawId).trim() : null;

  const [passData, setPassData] = useState(null);
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState(null);

  const loadDeliveryPass = useCallback(
    async (silent = false) => {
      if (!taskId) {
        setError('Missing mission ID.');
        setLoading(false);
        return;
      }
      try {
        if (!silent) setLoading(true);
        setError(null);
        const res = await volunteerService.getDeliveryQr(taskId);
        if (res?.task?.status === 'DELIVERED') {
          router.replace({ pathname: '/delivery-confirmed', params: { taskId } });
          return;
        }
        setPassData(res?.deliveryPass || res);
        setTask(res?.task || null);
      } catch (err) {
        if (err?.statusCode === 400 && err?.message?.toLowerCase().includes('delivered')) {
          router.replace({ pathname: '/delivery-confirmed', params: { taskId } });
          return;
        }
        setError(err.message || 'Unable to load your Delivery Pass.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [taskId, router]
  );

  useEffect(() => {
    loadDeliveryPass();
  }, [loadDeliveryPass]);

  // Poll every 8s to auto-detect when NGO scans this Delivery Pass
  useEffect(() => {
    if (!taskId) return;
    const interval = setInterval(async () => {
      try {
        const statusRes = await volunteerService.getQrStatus(taskId);
        if (statusRes?.status === 'DELIVERED' || statusRes?.deliveryVerificationStatus === 'VERIFIED') {
          clearInterval(interval);
          router.replace({ pathname: '/delivery-confirmed', params: { taskId } });
        }
      } catch (_) {}
    }, 8000);
    return () => clearInterval(interval);
  }, [taskId, router]);

  const handleRegenerate = () => {
    Alert.alert(
      'Regenerate Delivery Pass?',
      'This will invalidate the previous QR code and issue a new Delivery Pass.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          onPress: async () => {
            try {
              setRegenerating(true);
              await volunteerService.regenerateQrToken(taskId, 'DELIVERY');
              await loadDeliveryPass(true);
              Alert.alert('Pass Refreshed', 'A new secure Delivery Pass has been generated.');
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not regenerate pass.');
            } finally {
              setRegenerating(false);
            }
          },
        },
      ]
    );
  };

  if (loading && !passData) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading Your Delivery Pass...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && !passData) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.header, { paddingTop: insets.top > 0 ? 8 : SPACING.md }]}>
          <TouchableOpacity style={styles.circleBtn} onPress={() => router.back()}>
            <ArrowLeft size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Your Delivery Pass</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.centerBox}>
          <AlertCircle size={44} color={COLORS.danger} style={{ marginBottom: 10 }} />
          <Text style={styles.errorTitle}>Pass Unavailable</Text>
          <Text style={styles.errorSub}>{error}</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => loadDeliveryPass()}>
            <Text style={styles.primaryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const passId = passData?.passId || task?.deliveryPassId || `BS-DP-${(taskId || '').slice(-6).toUpperCase()}`;
  const foodTitle = passData?.foodTitle || task?.donation?.title || 'Surplus Food Batch';
  const quantity = passData?.quantity ?? task?.donation?.quantity ?? 0;
  const unit = passData?.unit || task?.donation?.unit || 'servings';
  const ngoName =
    passData?.ngoName ||
    task?.request?.recipient?.organizationName ||
    task?.request?.recipient?.name ||
    task?.recipientContact?.name ||
    'Recipient NGO';
  const pickupTime = passData?.pickupVerifiedAt || task?.pickupVerifiedAt || task?.pickupTime;
  const deliveryStatus = passData?.deliveryStatus || 'Awaiting Delivery';
  const qrPayload = passData?.qrPayload || '';
  const expiresAt = passData?.expiresAt;

  return (
    <View style={styles.safeArea}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <TouchableOpacity style={styles.circleBtn} onPress={() => router.back()}>
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Your Delivery Pass</Text>
        <TouchableOpacity
          style={styles.circleBtn}
          onPress={() => {
            setRefreshing(true);
            loadDeliveryPass(true);
          }}
        >
          <RefreshCw size={17} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadDeliveryPass(true);
            }}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Official Pass Card */}
        <View style={styles.passCard}>
          {/* Branding Banner */}
          <View style={styles.brandBanner}>
            <View style={styles.brandLeft}>
              <View style={styles.brandIconCircle}>
                <ShieldCheck size={20} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.brandName}>BhojanSeva</Text>
                <Text style={styles.brandSub}>OFFICIAL DELIVERY PASS</Text>
              </View>
            </View>
            <View style={styles.statusPill}>
              <View style={styles.statusDot} />
              <Text style={styles.statusPillText}>{deliveryStatus}</Text>
            </View>
          </View>

          {/* QR Code Box */}
          <View style={styles.qrSection}>
            <View style={styles.qrWrapper}>
              {qrPayload ? (
                <QRCode value={qrPayload} size={210} color="#0F172A" backgroundColor="#FFFFFF" />
              ) : (
                <ActivityIndicator size="large" color={COLORS.primary} />
              )}
            </View>
            <Text style={styles.qrInstruction}>
              Present this QR code to the NGO representative upon delivery arrival
            </Text>
          </View>

          {/* Dashed Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.notchLeft} />
            <View style={styles.dashedLine} />
            <View style={styles.notchRight} />
          </View>

          {/* Pass Metadata */}
          <View style={styles.metaSection}>
            <View style={styles.metaRow}>
              <View style={styles.metaLabelRow}>
                <Hash size={14} color={COLORS.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.metaLabel}>Delivery Pass ID</Text>
              </View>
              <Text style={styles.metaMono}>{passId}</Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaLabelRow}>
                <QrCode size={14} color={COLORS.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.metaLabel}>Task ID</Text>
              </View>
              <Text style={styles.metaMono}>#{(taskId || '').slice(-8).toUpperCase()}</Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaLabelRow}>
                <Utensils size={14} color={COLORS.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.metaLabel}>Food Item</Text>
              </View>
              <Text style={styles.metaVal} numberOfLines={1}>
                {foodTitle}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaLabelRow}>
                <Sparkles size={14} color={COLORS.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.metaLabel}>Quantity</Text>
              </View>
              <Text style={styles.metaVal}>
                {quantity} {unit}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaLabelRow}>
                <Building size={14} color={COLORS.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.metaLabel}>Recipient NGO</Text>
              </View>
              <Text style={styles.metaVal} numberOfLines={1}>
                {ngoName}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaLabelRow}>
                <Clock size={14} color={COLORS.textMuted} style={{ marginRight: 6 }} />
                <Text style={styles.metaLabel}>Pickup Verified</Text>
              </View>
              <Text style={styles.metaVal}>
                {pickupTime
                  ? new Date(pickupTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Verified'}
              </Text>
            </View>

            {expiresAt && (
              <View style={styles.expiryNote}>
                <Text style={styles.expiryNoteText}>
                  Valid until {new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Actions */}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => router.push({ pathname: '/route-tracking', params: { taskId } })}
          activeOpacity={0.88}
        >
          <Map size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.primaryBtnText}>Live Delivery Tracking</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.push(`/task/${taskId}`)}
          activeOpacity={0.88}
        >
          <CheckCircle2 size={17} color={COLORS.primaryDark} style={{ marginRight: 8 }} />
          <Text style={styles.secondaryBtnText}>Open Mission Details</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.regenBtn}
          onPress={handleRegenerate}
          disabled={regenerating}
        >
          {regenerating ? (
            <ActivityIndicator size="small" color={COLORS.textSecondary} />
          ) : (
            <Text style={styles.regenText}>Pass expired? Regenerate QR</Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 2,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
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
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  errorSub: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 18,
  },
  passCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  brandBanner: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: SPACING.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  brandSub: {
    color: '#BBF7D0',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F59E0B',
    marginRight: 5,
  },
  statusPillText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '800',
  },
  qrSection: {
    alignItems: 'center',
    paddingVertical: 22,
    paddingHorizontal: SPACING.md,
  },
  qrWrapper: {
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#DCFCE7',
    ...SHADOWS.sm,
  },
  qrInstruction: {
    marginTop: 14,
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: SPACING.md,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 20,
  },
  notchLeft: {
    width: 12,
    height: 20,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderLeftWidth: 0,
    borderColor: '#E2E8F0',
  },
  dashedLine: {
    flex: 1,
    height: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  notchRight: {
    width: 12,
    height: 20,
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: '#E2E8F0',
  },
  metaSection: {
    padding: SPACING.md,
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  metaVal: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: '700',
    maxWidth: '56%',
    textAlign: 'right',
  },
  metaMono: {
    fontSize: 12.5,
    color: COLORS.primaryDark,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  expiryNote: {
    marginTop: 4,
    backgroundColor: '#F0FDF4',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  expiryNoteText: {
    fontSize: 11.5,
    color: COLORS.primary,
    fontWeight: '700',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 15,
    marginBottom: 10,
    ...SHADOWS.md,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginBottom: 10,
  },
  secondaryBtnText: {
    color: COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  regenBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  regenText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
