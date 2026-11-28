import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  Switch,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Menu,
  Settings,
  Building,
  MapPin,
  Phone,
  Clock,
  Bell,
  ShieldCheck,
  HelpCircle,
  LogOut,
  ChevronRight,
  CheckCircle2,
  X,
  Edit3,
  Lock,
  Mail,
  Check,
  QrCode,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useDonorDrawer } from '../context/DonorDrawerContext';
import { authService } from '../services/authService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import DonorHeader from './DonorHeader';

export default function DonorProfileView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout, refreshUser } = useAuth();
  const { openDrawer, openDrawerModal } = useDonorDrawer();

  // Active edit modals
  const [activeModal, setActiveModal] = useState(null); // 'business' | 'address' | 'contact' | 'hours' | 'notifs' | 'password'

  // Form states
  const [name, setName] = useState(user?.name || '');
  const [orgName, setOrgName] = useState(user?.organizationName || 'Green Leaf Restaurant');
  const [phone, setPhone] = useState(user?.phone || '+91 98765 43001');
  const [address, setAddress] = useState(user?.address || 'SG Highway, Ahmedabad');
  const [operatingHours, setOperatingHours] = useState('9:00 AM - 11:00 PM');
  const [loading, setLoading] = useState(false);

  // Notification preferences
  const [pushNotifs, setPushNotifs] = useState(true);
  const [smsUrgent, setSmsUrgent] = useState(true);
  const [emailReceipts, setEmailReceipts] = useState(true);

  // Password modal
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passError, setPassError] = useState('');

  const handleSaveProfile = async () => {
    try {
      setLoading(true);
      await authService.updateProfile({
        name: name.trim() || user?.name,
        organizationName: orgName.trim() || user?.organizationName,
        phone: phone.trim() || user?.phone,
        address: address.trim() || user?.address,
      });
      await refreshUser();
      setActiveModal(null);
      Alert.alert('Saved! 🎉', 'Your donor profile details have been updated.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPass || !newPass) {
      setPassError('Please fill in both current and new password');
      return;
    }
    if (newPass.length < 6) {
      setPassError('New password must be at least 6 characters');
      return;
    }

    try {
      setLoading(true);
      setPassError('');
      await authService.changePassword(currentPass, newPass);
      setActiveModal(null);
      setCurrentPass('');
      setNewPass('');
      Alert.alert('Success', 'Password changed successfully');
    } catch (err) {
      setPassError(err.message || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out of BhojanSeva?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  const businessName = user?.organizationName || user?.name || 'Green Leaf Restaurant';

  return (
    <View style={styles.container}>
      {/* Header */}
      <DonorHeader
        variant="page"
        title="My Profile"
        subtitle="Manage your account & preferences"
        rightAction={
          <TouchableOpacity
            style={styles.iconCircle}
            onPress={() => setActiveModal('password')}
            accessibilityLabel="Account settings"
          >
            <Settings size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Curved Green Profile Banner */}
        <View style={styles.profileBanner}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Image
                source={require('../assets/splash-icon.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
              <Text style={styles.avatarBizText}>{businessName}</Text>
              <View style={styles.avatarCheckmark}>
                <Check size={12} color="#FFFFFF" strokeWidth={3} />
              </View>
            </View>
          </View>

          <Text style={styles.bizNameTitle}>{businessName}</Text>

          <View style={styles.verifiedBadgeRow}>
            <CheckCircle2 size={14} color="#15803D" style={{ marginRight: 4 }} />
            <Text style={styles.verifiedBadgeText}>Verified Donor</Text>
          </View>

          <Text style={styles.partnerSinceText}>Partner since: Jan 2025</Text>
        </View>

        {/* Menu Cards List (Matching Mockup 6) */}
        <View style={styles.menuContainer}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setActiveModal('business')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <Building size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Business Details</Text>
            </View>
            <ChevronRight size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setActiveModal('address')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <MapPin size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Pickup Address</Text>
            </View>
            <ChevronRight size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setActiveModal('contact')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <Phone size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Contact Information</Text>
            </View>
            <ChevronRight size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setActiveModal('hours')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <Clock size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Operating Hours</Text>
            </View>
            <Text style={styles.previewSubtext}>{operatingHours}</Text>
            <ChevronRight size={18} color={COLORS.textMuted} style={{ marginLeft: 6 }} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setActiveModal('notifs')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <Bell size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Notification Preferences</Text>
            </View>
            <ChevronRight size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => router.push({ pathname: '/qr-scanner', params: { mode: 'VOLUNTEER_ID' } })}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#DCFCE7' }]}>
              <QrCode size={19} color={COLORS.primaryDark} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuLabel, { color: COLORS.primaryDark, fontWeight: '700' }]}>Verify Volunteer Identity</Text>
              <Text style={styles.previewSubtext}>Scan volunteer QR badge before food handover</Text>
            </View>
            <ChevronRight size={18} color={COLORS.primaryDark} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => openDrawerModal('safety')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <ShieldCheck size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Food Safety Guidelines</Text>
            </View>
            <ChevronRight size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => openDrawerModal('support')}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#F1F5F9' }]}>
              <HelpCircle size={19} color={COLORS.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuLabel}>Help & Support</Text>
            </View>
            <ChevronRight size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Logout Button (Red Tinted Pill Matching Reference) */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <LogOut size={18} color="#DC2626" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL: Business Details */}
      <Modal visible={activeModal === 'business'} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Business Details</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Organization / Restaurant Name</Text>
            <TextInput
              style={styles.modalInput}
              value={orgName}
              onChangeText={setOrgName}
              placeholder="e.g. Green Leaf Restaurant"
            />
            <Text style={styles.inputLabel}>Primary Contact Name</Text>
            <TextInput
              style={styles.modalInput}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Rahul Sharma"
            />
            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveProfile} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.modalSaveText}>Save Business Details</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: Pickup Address */}
      <Modal visible={activeModal === 'address'} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Pickup Address</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Kitchen / Outlet Pickup Location</Text>
            <TextInput
              style={[styles.modalInput, { minHeight: 70, textAlignVertical: 'top' }]}
              value={address}
              onChangeText={setAddress}
              multiline
              placeholder="Enter full address where NGOs/volunteers collect food"
            />
            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveProfile} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.modalSaveText}>Update Pickup Address</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: Contact Information */}
      <Modal visible={activeModal === 'contact'} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Contact Information</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput
              style={styles.modalInput}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: '#F1F5F9' }]}
              value={user?.email || ''}
              editable={false}
            />
            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveProfile} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.modalSaveText}>Update Contact Info</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: Operating Hours */}
      <Modal visible={activeModal === 'hours'} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Operating Hours</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Daily Food Donation Hours</Text>
            <TextInput
              style={styles.modalInput}
              value={operatingHours}
              onChangeText={setOperatingHours}
              placeholder="e.g. 9:00 AM - 11:00 PM"
            />
            <TouchableOpacity
              style={styles.modalSaveBtn}
              onPress={() => {
                setActiveModal(null);
                Alert.alert('Saved', 'Operating hours updated.');
              }}
            >
              <Text style={styles.modalSaveText}>Save Operating Hours</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: Notification Preferences */}
      <Modal visible={activeModal === 'notifs'} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Notification Preferences</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Push Notifications</Text>
                <Text style={styles.switchSub}>Instant alerts when NGOs claim your food</Text>
              </View>
              <Switch value={pushNotifs} onValueChange={setPushNotifs} trackColor={{ true: COLORS.primary }} />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Urgent Pickup SMS</Text>
                <Text style={styles.switchSub}>Text notifications for volunteer arrival</Text>
              </View>
              <Switch value={smsUrgent} onValueChange={setSmsUrgent} trackColor={{ true: COLORS.primary }} />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Monthly Impact Summary</Text>
                <Text style={styles.switchSub}>Email report of meals saved and CO₂ offset</Text>
              </View>
              <Switch value={emailReceipts} onValueChange={setEmailReceipts} trackColor={{ true: COLORS.primary }} />
            </View>

            <TouchableOpacity
              style={styles.modalSaveBtn}
              onPress={() => {
                setActiveModal(null);
                Alert.alert('Updated', 'Notification preferences saved.');
              }}
            >
              <Text style={styles.modalSaveText}>Save Preferences</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL: Password / Security */}
      <Modal visible={activeModal === 'password'} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Change Password</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {passError ? <Text style={styles.passErrorText}>{passError}</Text> : null}

            <Text style={styles.inputLabel}>Current Password</Text>
            <TextInput
              style={styles.modalInput}
              value={currentPass}
              onChangeText={setCurrentPass}
              secureTextEntry
              placeholder="Enter current password"
            />

            <Text style={styles.inputLabel}>New Password</Text>
            <TextInput
              style={styles.modalInput}
              value={newPass}
              onChangeText={setNewPass}
              secureTextEntry
              placeholder="At least 6 characters"
            />

            <TouchableOpacity style={styles.modalSaveBtn} onPress={handleChangePassword} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.modalSaveText}>Update Password</Text>
              )}
            </TouchableOpacity>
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
  profileBanner: {
    backgroundColor: '#DCFCE7',
    borderRadius: RADIUS.xl,
    paddingVertical: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 8,
  },
  avatarCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 2,
    borderColor: '#BBF7D0',
    padding: 4,
  },
  logoImage: {
    width: 32,
    height: 32,
    marginBottom: 2,
  },
  avatarBizText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  avatarCheckmark: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#15803D',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  bizNameTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  verifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  verifiedBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803D',
  },
  partnerSinceText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  menuContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuTextCol: {
    flex: 1,
  },
  menuLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  previewSubtext: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 13,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 14.5,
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
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
    marginTop: 8,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  modalSaveBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.lg,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  passErrorText: {
    color: COLORS.danger,
    fontSize: 13,
    marginBottom: 8,
  },
});
