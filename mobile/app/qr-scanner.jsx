import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Zap,
  ZapOff,
  CheckCircle2,
  XCircle,
  QrCode,
  Sparkles,
  Keyboard,
  ShieldCheck,
  X,
  RefreshCw,
} from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { volunteerService } from '../services/volunteerService';
import { useAuth } from '../context/AuthContext';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';

export default function QrScannerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [scannedResult, setScannedResult] = useState(null); // { success: boolean, message: string, task: object }
  const [isCooldown, setIsCooldown] = useState(false);

  // Manual entry modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualTaskId, setManualTaskId] = useState('');
  const [manualToken, setManualToken] = useState('');

  const handleBarcodeScanned = async (scanningResult) => {
    if (isCooldown || isVerifying || scannedResult) return;
    const { data } = scanningResult;
    if (!data) return;

    setIsCooldown(true);
    await processQrData(data);
  };

  const processQrData = async (rawString) => {
    try {
      setIsVerifying(true);
      let taskId = '';
      let token = '';
      let purpose = '';

      try {
        const parsed = JSON.parse(rawString);
        taskId = parsed.taskId;
        token = parsed.token;
        purpose = parsed.purpose;
      } catch (e) {
        // Fallback: raw token string
        token = rawString.trim();
      }

      if (!token) {
        throw new Error('QR code did not contain a valid BhojanSeva pass token.');
      }

      // If user is a donor, verify pickup
      // If user is recipient NGO, verify delivery
      let isDelivery = user?.role === 'recipient' || purpose === 'DELIVERY';
      let res;
      if (user?.role === 'donor' || purpose === 'PICKUP') {
        res = await volunteerService.verifyPickupQr(token, taskId);
      } else if (user?.role === 'recipient' || purpose === 'DELIVERY') {
        res = await volunteerService.verifyDeliveryQr(token, taskId);
      } else {
        // Volunteer or admin: attempt based on purpose
        if (purpose === 'PICKUP') {
          res = await volunteerService.verifyPickupQr(token, taskId);
        } else {
          isDelivery = true;
          res = await volunteerService.verifyDeliveryQr(token, taskId);
        }
      }

      setScannedResult({
        success: true,
        message: res?.message || 'Verification Successful!',
        task: res?.task,
        isDelivery,
      });
    } catch (err) {
      setScannedResult({
        success: false,
        message: err.message || 'Verification failed. Token may be expired or unauthorized.',
      });
    } finally {
      setIsVerifying(false);
      setTimeout(() => setIsCooldown(false), 2000);
    }
  };

  const submitManualCode = async () => {
    if (!manualToken.trim() || !manualTaskId.trim()) {
      Alert.alert('Missing Details', 'Please provide both the Task ID and Pass Token.');
      return;
    }
    setIsManualModalOpen(false);
    await processQrData(
      JSON.stringify({
        taskId: manualTaskId.trim(),
        token: manualToken.trim(),
        purpose: user?.role === 'donor' ? 'PICKUP' : 'DELIVERY',
      })
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Overlay Header */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top + SPACING.sm }]}>
        <TouchableOpacity style={styles.iconCircle} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Scan QR Code</Text>

        <TouchableOpacity
          style={styles.iconCircle}
          onPress={() => setTorchEnabled(!torchEnabled)}
        >
          {torchEnabled ? <Zap size={20} color="#FBBF24" /> : <ZapOff size={20} color="#FFFFFF" />}
        </TouchableOpacity>
      </View>

      {/* Camera View or Permission Prompt */}
      {!permission ? (
        <View style={styles.centerPrompt}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.promptText}>Initializing camera...</Text>
        </View>
      ) : !permission.granted ? (
        <View style={styles.centerPrompt}>
          <QrCode size={54} color={COLORS.primary} style={{ marginBottom: 12 }} />
          <Text style={styles.promptTitle}>Camera Access Required</Text>
          <Text style={styles.promptSub}>
            BhojanSeva requires camera permission to scan volunteer mission passes.
          </Text>
          <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
            <Text style={styles.permBtnText}>Grant Camera Permission</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.manualEntryBtn}
            onPress={() => setIsManualModalOpen(true)}
          >
            <Keyboard size={16} color={COLORS.primary} style={{ marginRight: 6 }} />
            <Text style={styles.manualEntryText}>Enter Code Manually</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.cameraContainer}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            enableTorch={torchEnabled}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
            onBarcodeScanned={handleBarcodeScanned}
          />

          {/* Scanner Cutout Frame */}
          <View style={styles.overlayArea}>
            <View style={styles.unfocusedTop} />
            <View style={styles.middleRow}>
              <View style={styles.unfocusedSide} />
              <View style={styles.frameTarget}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                {isVerifying && (
                  <View style={styles.scanningLoader}>
                    <ActivityIndicator size="large" color="#FFFFFF" />
                    <Text style={styles.verifyingText}>Verifying Pass...</Text>
                  </View>
                )}
              </View>
              <View style={styles.unfocusedSide} />
            </View>
            <View style={styles.unfocusedBottom}>
              <Text style={styles.instructionText}>
                {user?.role === 'donor'
                  ? 'Align the volunteer’s Pickup Pass QR inside this frame'
                  : 'Align the volunteer’s Delivery Pass QR inside this frame'}
              </Text>

              <TouchableOpacity
                style={styles.manualInputTrigger}
                onPress={() => setIsManualModalOpen(true)}
              >
                <Keyboard size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.manualInputTriggerText}>Enter Pass Manually</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Manual Input Modal */}
      <Modal visible={isManualModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeading}>Enter Pass Code</Text>
              <TouchableOpacity onPress={() => setIsManualModalOpen(false)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Mission / Task ID</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 67450a8b9..."
              value={manualTaskId}
              onChangeText={setManualTaskId}
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>Pass Token</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. a7f90c3..."
              value={manualToken}
              onChangeText={setManualToken}
              autoCapitalize="none"
            />

            <TouchableOpacity style={styles.submitCodeBtn} onPress={submitManualCode}>
              <Text style={styles.submitCodeText}>Verify Mission Pass</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Result Modal */}
      <Modal visible={Boolean(scannedResult)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { alignItems: 'center', paddingVertical: 26 }]}>
            {scannedResult?.success ? (
              <>
                <View style={[styles.resultIconCircle, { backgroundColor: '#DCFCE7' }]}>
                  <CheckCircle2 size={44} color={COLORS.primary} strokeWidth={2.4} />
                </View>
                <Text style={styles.resultHeading}>Verification Successful!</Text>
                <Text style={styles.resultMessage}>{scannedResult.message}</Text>
                {scannedResult.task?.donation?.title && (
                  <Text style={styles.resultFoodTitle}>
                    Food: {scannedResult.task.donation.title}
                  </Text>
                )}

                {scannedResult?.isDelivery ? (
                  <TouchableOpacity
                    style={styles.finishBtn}
                    onPress={() => {
                      setScannedResult(null);
                      router.replace('/delivery-confirmed');
                    }}
                  >
                    <Text style={styles.finishBtnText}>View Delivery Confirmation 🎉</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.finishBtn}
                    onPress={() => {
                      setScannedResult(null);
                      router.back();
                    }}
                  >
                    <Text style={styles.finishBtnText}>Return to Dashboard</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <>
                <View style={[styles.resultIconCircle, { backgroundColor: '#FEE2E2' }]}>
                  <XCircle size={44} color={COLORS.danger} strokeWidth={2.4} />
                </View>
                <Text style={[styles.resultHeading, { color: COLORS.danger }]}>
                  Verification Failed
                </Text>
                <Text style={styles.resultMessage}>{scannedResult?.message}</Text>

                <TouchableOpacity
                  style={[styles.finishBtn, { backgroundColor: COLORS.danger }]}
                  onPress={() => setScannedResult(null)}
                >
                  <RefreshCw size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.finishBtnText}>Try Again</Text>
                </TouchableOpacity>
              </>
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
    backgroundColor: '#0F172A',
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  centerPrompt: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  promptTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  promptSub: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  promptText: {
    color: '#FFFFFF',
    fontSize: 14,
    marginTop: 10,
  },
  permBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: RADIUS.full,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  manualEntryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 8,
  },
  manualEntryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  cameraContainer: {
    flex: 1,
  },
  overlayArea: {
    ...StyleSheet.absoluteFillObject,
  },
  unfocusedTop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  middleRow: {
    flexDirection: 'row',
    height: 250,
  },
  unfocusedSide: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
  },
  frameTarget: {
    width: 250,
    height: 250,
    position: 'relative',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#22C55E',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 10,
  },
  scanningLoader: {
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    padding: 14,
    borderRadius: 14,
  },
  verifyingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 8,
  },
  unfocusedBottom: {
    flex: 1.3,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    alignItems: 'center',
    paddingTop: 24,
    paddingHorizontal: SPACING.lg,
  },
  instructionText: {
    color: '#E2E8F0',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  manualInputTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  manualInputTriggerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: SPACING.lg,
    width: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  submitCodeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  submitCodeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  resultIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  resultHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  resultMessage: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginVertical: 6,
    paddingHorizontal: SPACING.md,
  },
  resultFoodTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 14,
  },
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    paddingHorizontal: 26,
    borderRadius: RADIUS.full,
    width: '85%',
    marginTop: 8,
  },
  finishBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
