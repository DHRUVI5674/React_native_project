import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  Image,
  Switch,
} from 'react-native';
import {
  Mail,
  Phone,
  MapPin,
  FileText,
  Sliders,
  Clock,
  Compass,
  Settings,
  HelpCircle,
  LogOut,
  ChevronRight,
  CheckCircle2,
  Edit3,
  X,
  Lock,
  QrCode,
  ShieldCheck,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import NgoHeader from './NgoHeader';
import { useNgoDrawer } from '../context/NgoDrawerContext';

export default function NgoProfileView() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const { openDrawerModal } = useNgoDrawer();

  const [activeModal, setActiveModal] = useState(null); // 'edit' | 'password' | 'preferences' | 'hours' | 'areas'
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [orgName, setOrgName] = useState(user?.organizationName || 'Sneha Foundation');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');

  const [vegPreferred, setVegPreferred] = useState(true);
  const [instantPickup, setInstantPickup] = useState(true);
  const [operatingHours, setOperatingHours] = useState('8:00 AM - 10:00 PM');
  const [serviceAreas, setServiceAreas] = useState(user?.address || 'Ahmedabad Central & West');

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
      Alert.alert('Profile Updated', 'Your NGO organization details have been saved.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPass || !newPass) {
      setPassError('Please fill in both current and new password.');
      return;
    }
    if (newPass.length < 6) {
      setPassError('New password must be at least 6 characters.');
      return;
    }
    try {
      setLoading(true);
      setPassError('');
      await authService.changePassword({
        currentPassword: currentPass,
        newPassword: newPass,
      });
      setActiveModal(null);
      setCurrentPass('');
      setNewPass('');
      Alert.alert('Success', 'Your password has been updated.');
    } catch (err) {
      setPassError(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of BhojanSeva?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const orgDisplay = user?.organizationName || user?.name || 'Sneha Foundation';

  return (
    <View style={styles.container}>
      <NgoHeader
        variant="page"
        title="My Profile"
        subtitle="NGO account & collection preferences"
        rightAction={
          <TouchableOpacity
            style={styles.settingsMiniBtn}
            onPress={() => setActiveModal('password')}
            accessibilityLabel="Account settings"
          >
            <Settings size={19} color={COLORS.textPrimary} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Organization Banner Card */}
        <View style={styles.profileCard}>
          <View style={styles.logoCircle}>
            <Image
              source={require('../assets/bhojanseva-logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.orgName}>{orgDisplay}</Text>

          <View style={styles.badgeRow}>
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>Recipient NGO</Text>
            </View>
            <View style={styles.verifiedBadge}>
              <CheckCircle2 size={13} color={COLORS.primary} style={{ marginRight: 4 }} />
              <Text style={styles.verifiedText}>Verified Partner</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.editProfileBtn}
            onPress={() => setActiveModal('edit')}
          >
            <Edit3 size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.editProfileText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Account Information */}
        <Text style={styles.sectionLabel}>ACCOUNT INFORMATION</Text>
        <View style={styles.whiteCard}>
          <View style={styles.infoRow}>
            <View style={styles.greenIconBox}>
              <Mail size={17} color={COLORS.primary} />
            </View>
            <View style={styles.infoTextCol}>
              <Text style={styles.infoTitle}>Email</Text>
              <Text style={styles.infoValue}>{user?.email || 'Not provided'}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={styles.greenIconBox}>
              <Phone size={17} color={COLORS.primary} />
            </View>
            <View style={styles.infoTextCol}>
              <Text style={styles.infoTitle}>Phone</Text>
              <Text style={styles.infoValue}>{user?.phone || 'Not provided'}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={styles.greenIconBox}>
              <MapPin size={17} color={COLORS.primary} />
            </View>
            <View style={styles.infoTextCol}>
              <Text style={styles.infoTitle}>Address</Text>
              <Text style={styles.infoValue}>{user?.address || 'Not provided'}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={styles.greenIconBox}>
              <FileText size={17} color={COLORS.primary} />
            </View>
            <View style={styles.infoTextCol}>
              <Text style={styles.infoTitle}>Registration Details</Text>
              <Text style={styles.infoValue}>
                {user?.registrationNumber || 'Registered Social Welfare NGO'}
              </Text>
            </View>
          </View>
        </View>

        {/* Operations & Preferences */}
        <Text style={styles.sectionLabel}>NGO OPERATIONS & SETTINGS</Text>
        <View style={styles.whiteCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push({ pathname: '/qr-scanner', params: { mode: 'VOLUNTEER_ID' } })}
          >
            <View style={[styles.greenIconBox, { backgroundColor: '#DCFCE7' }]}>
              <QrCode size={17} color={COLORS.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: COLORS.primaryDark, fontWeight: '700' }]}>Verify Volunteer Identity</Text>
              <Text style={styles.menuSub}>Scan badge to confirm volunteer identity</Text>
            </View>
            <ChevronRight size={17} color={COLORS.primaryDark} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              Alert.alert(
                'Verification Documents',
                'Your NGO registration & food safety verification is active and approved.'
              )
            }
          >
            <View style={styles.greenIconBox}>
              <FileText size={17} color={COLORS.primary} />
            </View>
            <Text style={styles.menuTitle}>Verification Documents</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('preferences')}
          >
            <View style={styles.greenIconBox}>
              <Sliders size={17} color={COLORS.primary} />
            </View>
            <Text style={styles.menuTitle}>Collection Preferences</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('hours')}
          >
            <View style={styles.greenIconBox}>
              <Clock size={17} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Operating Hours</Text>
              <Text style={styles.menuSub}>{operatingHours}</Text>
            </View>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('areas')}
          >
            <View style={styles.greenIconBox}>
              <Compass size={17} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Service Areas</Text>
              <Text style={styles.menuSub} numberOfLines={1}>{serviceAreas}</Text>
            </View>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('password')}
          >
            <View style={styles.greenIconBox}>
              <Lock size={17} color={COLORS.primary} />
            </View>
            <Text style={styles.menuTitle}>Account Settings</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => openDrawerModal('help')}
          >
            <View style={styles.greenIconBox}>
              <HelpCircle size={17} color={COLORS.primary} />
            </View>
            <Text style={styles.menuTitle}>Help & Support</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <LogOut size={18} color={COLORS.danger} style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={activeModal === 'edit'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Edit NGO Profile</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Contact Person Name</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} />

            <Text style={styles.inputLabel}>Organization Name</Text>
            <TextInput style={styles.input} value={orgName} onChangeText={setOrgName} />

            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

            <Text style={styles.inputLabel}>Address</Text>
            <TextInput style={styles.input} value={address} onChangeText={setAddress} />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={loading}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>Save Changes</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Collection Preferences Modal */}
      <Modal visible={activeModal === 'preferences'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Collection Preferences</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Prefer Pure Veg Donations</Text>
                <Text style={styles.switchSub}>Prioritize vegetarian surplus meals</Text>
              </View>
              <Switch value={vegPreferred} onValueChange={setVegPreferred} trackColor={{ true: COLORS.primary }} />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Instant Pickup Alerts</Text>
                <Text style={styles.switchSub}>Notify immediately for nearby urgent food</Text>
              </View>
              <Switch value={instantPickup} onValueChange={setInstantPickup} trackColor={{ true: COLORS.primary }} />
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.saveText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Operating Hours Modal */}
      <Modal visible={activeModal === 'hours'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Operating Hours</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Collection Window</Text>
            <TextInput style={styles.input} value={operatingHours} onChangeText={setOperatingHours} />
            <TouchableOpacity style={styles.saveBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.saveText}>Save Hours</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Service Areas Modal */}
      <Modal visible={activeModal === 'areas'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Service Areas</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Primary Zones Covered</Text>
            <TextInput style={styles.input} value={serviceAreas} onChangeText={setServiceAreas} />
            <TouchableOpacity style={styles.saveBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.saveText}>Save Service Areas</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={activeModal === 'password'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Account Settings</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {passError ? <Text style={styles.errorText}>{passError}</Text> : null}

            <Text style={styles.inputLabel}>Current Password</Text>
            <TextInput
              style={styles.input}
              value={currentPass}
              onChangeText={setCurrentPass}
              secureTextEntry
              placeholder="Enter current password"
            />

            <Text style={styles.inputLabel}>New Password</Text>
            <TextInput
              style={styles.input}
              value={newPass}
              onChangeText={setNewPass}
              secureTextEntry
              placeholder="At least 6 characters"
            />

            <TouchableOpacity style={styles.saveBtn} onPress={handleChangePassword} disabled={loading}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>Update Password</Text>}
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
  settingsMiniBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl * 2,
  },
  profileCard: {
    backgroundColor: '#DCFCE7',
    borderRadius: 24,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  logoCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    ...SHADOWS.sm,
  },
  logoImage: {
    width: 56,
    height: 56,
  },
  orgName: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primaryDark,
    textAlign: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  typeBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  typeBadgeText: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '800',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  verifiedText: {
    color: COLORS.primaryDark,
    fontSize: 11,
    fontWeight: '700',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: RADIUS.full,
    marginTop: 14,
  },
  editProfileText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.7,
    marginBottom: 8,
    marginLeft: 4,
  },
  whiteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  greenIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoTextCol: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '700',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  menuTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  menuSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 6,
  },
});
