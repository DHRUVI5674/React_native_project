import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Zap,
  ZapOff,
  CheckCircle2,
  XCircle,
  QrCode,
  Keyboard,
  X,
  RefreshCw,
  Settings,
  ShieldCheck,
  User,
  Sparkles,
} from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { volunteerService } from '../services/volunteerService';
import { useAuth } from '../context/AuthContext';
import { COLORS, SPACING, RADIUS } from '../constants/theme';

export default function QrScannerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const { user } = useAuth();

  const expectedTaskId = Array.isArray(params?.taskId)
    ? params.taskId[0]
    : params?.taskId || null;
  const paramMode = Array.isArray(params?.mode) ? params.mode[0] : params?.mode || null;

  // Determine strict scanner purpose:
  // Explicitly passed paramMode has priority: 'PICKUP' | 'DELIVERY' | 'VOLUNTEER_ID'
  const scannerPurpose =
    paramMode === 'PICKUP' || paramMode === 'DELIVERY' || paramMode === 'VOLUNTEER_ID'
      ? paramMode
      : user?.role === 'volunteer'
      ? 'PICKUP'
      : user?.role === 'recipient'
      ? 'DELIVERY'
      : 'VOLUNTEER_ID';

  const isPickupScanner = scannerPurpose === 'PICKUP';
  const isDeliveryScanner = scannerPurpose === 'DELIVERY';
  const isVolunteerIdScanner = scannerPurpose === 'VOLUNTEER_ID';

  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [scannedResult, setScannedResult] = useState(null);

  // Synchronous ref lock prevents duplicate scans across rapid camera frames
  const scanLockRef = useRef(false);

  // Manual entry modal
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualTaskId, setManualTaskId] = useState(expectedTaskId || '');
  const [manualToken, setManualToken] = useState('');

  const handleBarcodeScanned = async (scanningResult) => {
    if (scanLockRef.current || isVerifying || scannedResult) return;
    const { data } = scanningResult || {};
    if (!data) return;

    scanLockRef.current = true;
    await processQrData(data);
  };

  const resetScanner = () => {
    setScannedResult(null);
    setTimeout(() => {
      scanLockRef.current = false;
    }, 600);
  };

  const processQrData = async (rawString) => {
    try {
      setIsVerifying(true);
      let parsed = null;
      try {
        parsed = JSON.parse(rawString);
      } catch (_) {
        throw new Error('Invalid QR code format. Please scan a BhojanSeva QR code.');
      }

      if (!parsed || typeof parsed !== 'object' || !parsed.token) {
        throw new Error('Invalid QR code. Security token missing.');
      }

      const { taskId, donationId, purpose, token, volunteerId } = parsed;

      // Never treat PICKUP, DELIVERY, and VOLUNTEER_ID QR types as interchangeable
      if (purpose && purpose !== scannerPurpose) {
        let msg = 'Invalid QR code.';
        if (isPickupScanner) {
          msg = 'Invalid QR code. Please scan the Donor Pickup QR, not a Delivery Pass or Volunteer ID.';
        } else if (isDeliveryScanner) {
          msg = 'Invalid QR code. Please scan the Volunteer Delivery Pass, not a Pickup QR or Volunteer ID.';
        } else if (isVolunteerIdScanner) {
          msg = 'Invalid QR code. Please scan the Volunteer Identity QR, not a mission pass.';
        }
        throw new Error(msg);
      }

      // Handle VOLUNTEER_ID verification
      if (isVolunteerIdScanner) {
        const res = await volunteerService.verifyVolunteerId(token, {
          taskId: expectedTaskId || taskId || undefined,
          volunteerId: volunteerId || undefined,
        });

        setScannedResult({
          success: true,
          purpose: 'VOLUNTEER_ID',
          message: res?.message || 'Volunteer identity verified successfully.',
          volunteer: res?.volunteer || null,
        });
        return;
      }

      // For PICKUP and DELIVERY, taskId is required
      const resolvedTaskId = taskId || expectedTaskId;
      if (!resolvedTaskId) {
        throw new Error('Mission Task ID is missing from QR.');
      }

      if (expectedTaskId && resolvedTaskId !== expectedTaskId) {
        throw new Error('This QR code does not match the selected mission.');
      }

      let res;
      if (isPickupScanner) {
        res = await volunteerService.verifyPickupQr(token, resolvedTaskId, {
          expectedTaskId: expectedTaskId || undefined,
          donationId: donationId || undefined,
        });
      } else {
        res = await volunteerService.verifyDeliveryQr(token, resolvedTaskId, {
          expectedTaskId: expectedTaskId || undefined,
        });
      }

      setScannedResult({
        success: true,
        purpose: scannerPurpose,
        message:
          res?.message ||
          (isPickupScanner
            ? 'Pickup verified successfully. Delivery pass generated.'
            : 'Delivery verified successfully.'),
        task: res?.task || null,
        taskId: res?.task?._id || resolvedTaskId,
        deliveryPass: res?.deliveryPass || null,
        isPickup: isPickupScanner,
      });
    } catch (err) {
      setScannedResult({
        success: false,
        purpose: scannerPurpose,
        message: err.message || 'Invalid QR code.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const submitManualCode = async () => {
    if (!manualToken.trim()) {
      Alert.alert('Missing Token', 'Please enter the pass token.');
      return;
    }
    if (!isVolunteerIdScanner && !manualTaskId.trim()) {
      Alert.alert('Missing Task ID', 'Please enter the Mission / Task ID.');
      return;
    }
    setIsManualModalOpen(false);
    scanLockRef.current = true;
    await processQrData(
      JSON.stringify({
        taskId: manualTaskId.trim() || undefined,
        token: manualToken.trim(),
        purpose: scannerPurpose,
      })
    );
  };

  const getHeaderTitle = () => {
    if (isPickupScanner) return 'Pickup QR Scanner';
    if (isDeliveryScanner) return 'Delivery QR Scanner';
    return 'Verify Volunteer Identity';
  };

  const getHeaderSub = () => {
    if (isPickupScanner) return 'Scan Donor Pickup QR';
    if (isDeliveryScanner) return 'Scan Volunteer Delivery Pass';
    return 'Scan Volunteer Identity QR';
  };

  const getInstructionText = () => {
    if (isPickupScanner) {
      return 'Align the Donor’s Pickup QR inside the frame to confirm food collection';
    }
    if (isDeliveryScanner) {
      return 'Align the Volunteer’s Delivery Pass QR inside the frame to complete delivery';
    }
    return 'Align the Volunteer’s Identity QR inside the frame to verify their credentials';
  };

  return (
    <View style={styles.container}>
      {/* Top Overlay Header */}
      <View style={[styles.headerOverlay, { paddingTop: insets.top + SPACING.sm }]}>
        <TouchableOpacity style={styles.iconCircle} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <Text style={styles.headerTitle}>{getHeaderTitle()}</Text>
          <Text style={styles.headerSub}>{getHeaderSub()}</Text>
        </View>

        <TouchableOpacity
          style={styles.iconCircle}
          onPress={() => setTorchEnabled(!torchEnabled)}
        >
          {torchEnabled ? (
            <Zap size={20} color="#FBBF24" />
          ) : (
            <ZapOff size={20} color="#FFFFFF" />
          )}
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
            {permission.canAskAgain === false
              ? 'Camera permission was denied. Please enable Camera access in your device settings to scan QR codes.'
              : 'BhojanSeva requires camera permission to scan verification QR codes.'}
          </Text>
          {permission.canAskAgain !== false ? (
            <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
              <Text style={styles.permBtnText}>Grant Camera Permission</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.permBtn}
              onPress={() => Linking.openSettings()}
            >
              <Settings size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.permBtnText}>Open Device Settings</Text>
            </TouchableOpacity>
          )}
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
            onBarcodeScanned={
              isVerifying || scannedResult ? undefined : handleBarcodeScanned
            }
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
                    <Text style={styles.verifyingText}>Verifying QR...</Text>
                  </View>
                )}
              </View>
              <View style={styles.unfocusedSide} />
            </View>
            <View style={styles.unfocusedBottom}>
              <Text style={styles.instructionText}>{getInstructionText()}</Text>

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
              <Text style={styles.modalHeading}>
                {isVolunteerIdScanner ? 'Enter Volunteer Code' : 'Enter Pass Code'}
              </Text>
              <TouchableOpacity onPress={() => setIsManualModalOpen(false)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {!isVolunteerIdScanner && (
              <>
                <Text style={styles.inputLabel}>Mission / Task ID</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 67450a8b9..."
                  value={manualTaskId}
                  onChangeText={setManualTaskId}
                  autoCapitalize="none"
                />
              </>
            )}

            <Text style={styles.inputLabel}>Pass Token</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. a7f90c3..."
              value={manualToken}
              onChangeText={setManualToken}
              autoCapitalize="none"
            />

            <TouchableOpacity style={styles.submitCodeBtn} onPress={submitManualCode}>
              <Text style={styles.submitCodeText}>
                {isPickupScanner
                  ? 'Verify Pickup QR'
                  : isDeliveryScanner
                  ? 'Verify Delivery Pass'
                  : 'Verify Volunteer Identity'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Result Modal */}
      <Modal visible={Boolean(scannedResult)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { alignItems: 'center', paddingVertical: 26 }]}>
            {scannedResult?.success ? (
              scannedResult?.purpose === 'VOLUNTEER_ID' ? (
                /* Volunteer ID Verification Success Card */
                <>
                  <View style={[styles.resultIconCircle, { backgroundColor: '#DCFCE7' }]}>
                    <ShieldCheck size={44} color={COLORS.primary} strokeWidth={2.4} />
                  </View>
                  <Text style={styles.resultHeading}>Volunteer Verified! ✓</Text>
                  <Text style={styles.resultVolunteerName}>
                    {scannedResult.volunteer?.name || 'Verified Volunteer'}
                  </Text>

                  <View style={styles.volunteerIdCard}>
                    <View style={styles.volunteerBadgeRow}>
                      <Sparkles size={14} color={COLORS.primary} style={{ marginRight: 6 }} />
                      <Text style={styles.volunteerBadgeText}>BhojanSeva Certified Volunteer</Text>
                    </View>

                    <View style={styles.volunteerIdInfoRow}>
                      <Text style={styles.volunteerIdLabel}>Volunteer ID</Text>
                      <Text style={styles.volunteerIdVal}>
                        {scannedResult.volunteer?.publicId || 'BS-VOL'}
                      </Text>
                    </View>

                    <View style={styles.volunteerIdInfoRow}>
                      <Text style={styles.volunteerIdLabel}>Account Status</Text>
                      <Text style={[styles.volunteerIdVal, { color: '#15803D' }]}>Active & Verified</Text>
                    </View>

                    {scannedResult.volunteer?.activeMission && (
                      <View style={styles.volunteerMissionBox}>
                        <Text style={styles.volunteerMissionLabel}>
                          {scannedResult.volunteer.activeMission.roleMatch || 'Active Delivery Mission'}
                        </Text>
                        <Text style={styles.volunteerMissionTitle} numberOfLines={1}>
                          {scannedResult.volunteer.activeMission.title}
                        </Text>
                      </View>
                    )}
                  </View>

                  <TouchableOpacity
                    style={styles.finishBtn}
                    onPress={() => {
                      setScannedResult(null);
                      scanLockRef.current = false;
                      router.back();
                    }}
                  >
                    <Text style={styles.finishBtnText}>Done</Text>
                  </TouchableOpacity>
                </>
              ) : (
                /* Pickup or Delivery Verification Success */
                <>
                  <View style={[styles.resultIconCircle, { backgroundColor: '#DCFCE7' }]}>
                    <CheckCircle2 size={44} color={COLORS.primary} strokeWidth={2.4} />
                  </View>
                  <Text style={styles.resultHeading}>
                    {scannedResult.isPickup ? 'Pickup Verified!' : 'Delivery Verified!'}
                  </Text>
                  <Text style={styles.resultMessage}>{scannedResult.message}</Text>
                  {scannedResult.task?.donation?.title && (
                    <Text style={styles.resultFoodTitle}>
                      Food: {scannedResult.task.donation.title}
                    </Text>
                  )}

                  {scannedResult.isPickup ? (
                    <TouchableOpacity
                      style={styles.finishBtn}
                      onPress={() => {
                        const tid = scannedResult.taskId;
                        setScannedResult(null);
                        scanLockRef.current = false;
                        router.replace({ pathname: '/delivery-pass', params: { taskId: tid } });
                      }}
                    >
                      <Text style={styles.finishBtnText}>Open Your Delivery Pass</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.finishBtn}
                      onPress={() => {
                        const tid = scannedResult.taskId;
                        setScannedResult(null);
                        scanLockRef.current = false;
                        router.replace({ pathname: '/delivery-confirmed', params: { taskId: tid } });
                      }}
                    >
                      <Text style={styles.finishBtnText}>View Delivery Receipt</Text>
                    </TouchableOpacity>
                  )}
                </>
              )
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
                  onPress={resetScanner}
                >
                  <RefreshCw size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.finishBtnText}>Scan Again</Text>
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
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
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
    fontSize: 16.5,
    fontWeight: '800',
  },
  headerSub: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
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
    flexDirection: 'row',
    alignItems: 'center',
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
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    padding: 16,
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
  resultVolunteerName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
    marginBottom: 8,
  },
  volunteerIdCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    width: '100%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 10,
    gap: 8,
  },
  volunteerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  volunteerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  volunteerIdInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  volunteerIdLabel: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  volunteerIdVal: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  volunteerMissionBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  volunteerMissionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
    marginBottom: 2,
  },
  volunteerMissionTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E293B',
  },
});
