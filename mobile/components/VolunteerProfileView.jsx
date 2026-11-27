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
  Switch,
} from 'react-native';
import {
  Mail,
  Phone,
  MapPin,
  Clock,
  Compass,
  Bike,
  Settings,
  HelpCircle,
  LogOut,
  ChevronRight,
  CheckCircle2,
  Edit3,
  X,
  Lock,
  Award,
  ClipboardList,
  Bell,
  History,
  Image as ImageIcon,
} from 'lucide-react-native';
import { Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import VolunteerHeader from './VolunteerHeader';
import { useVolunteerDrawer } from '../context/VolunteerDrawerContext';

export default function VolunteerProfileView() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const { openDrawerModal } = useVolunteerDrawer();

  const [activeModal, setActiveModal] = useState(null); // 'edit' | 'password' | 'availability' | 'vehicle'
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState(user?.name || 'Aarav Mehta');
  const [phone, setPhone] = useState(user?.phone || '+91 98765 43210');
  const [address, setAddress] = useState(user?.address || 'Ahmedabad, Gujarat');

  const [isAvailable, setIsAvailable] = useState(user?.availabilityStatus !== 'offline');
  const [maxDistance, setMaxDistance] = useState('10 km');
  const [vehicleType, setVehicleType] = useState('Two-wheeler');

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passError, setPassError] = useState('');

  const handleSaveProfile = async () => {
    try {
      setLoading(true);
      await authService.updateProfile({
        name: name.trim() || user?.name,
        phone: phone.trim() || user?.phone,
        address: address.trim() || user?.address,
      });
      await refreshUser();
      setActiveModal(null);
      Alert.alert('Profile Saved', 'Your volunteer profile details have been updated.');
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

  const volunteerDisplayName = user?.name || 'Aarav Mehta';

  return (
    <View style={styles.container}>
      <VolunteerHeader
        variant="page"
        title="My Profile"
        subtitle="Volunteer status, missions & preferences"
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
        {/* Volunteer Identity Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarWrapper}>
            <Image
              source={{
                uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&auto=format&fit=crop&q=80',
              }}
              style={styles.avatarImg}
            />
            <View style={styles.avatarVerifiedBadge}>
              <CheckCircle2 size={16} color="#FFFFFF" />
            </View>
          </View>

          <Text style={styles.volunteerName}>{volunteerDisplayName}</Text>
          <Text style={styles.volunteerIdText}>
            Volunteer ID: {user?.volunteerId || 'VOL1024'}
          </Text>

          {/* Availability Toggle */}
          <View style={styles.availabilityRow}>
            <Text style={styles.availText}>Available for Tasks</Text>
            <Switch
              value={isAvailable}
              onValueChange={setIsAvailable}
              trackColor={{ false: '#E2E8F0', true: '#15803D' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            style={styles.editProfileBtn}
            onPress={() => setActiveModal('edit')}
            activeOpacity={0.8}
          >
            <Edit3 size={15} color="#15803D" style={{ marginRight: 6 }} />
            <Text style={styles.editProfileText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Contact Information */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>Contact Information</Text>
        </View>
        <View style={styles.whiteCard}>
          <View style={styles.infoRow}>
            <Phone size={17} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.infoValue}>{user?.phone || '+91 98765 43210'}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Mail size={17} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.infoValue}>{user?.email || 'aarav.mehta@email.com'}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <MapPin size={17} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.infoValue}>{user?.address || 'Ahmedabad, Gujarat'}</Text>
          </View>
        </View>

        {/* Navigation Menu */}
        <View style={styles.whiteCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/(tabs)/activity')}
          >
            <ClipboardList size={18} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.menuTitle}>My Tasks</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/(tabs)/activity')}
          >
            <History size={18} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.menuTitle}>Delivery History</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => router.push('/(tabs)/notifications')}
          >
            <Bell size={18} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.menuTitle}>Notifications</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setActiveModal('password')}
          >
            <Settings size={18} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.menuTitle}>Settings</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => openDrawerModal('help')}
          >
            <HelpCircle size={18} color="#15803D" style={{ marginRight: 12 }} />
            <Text style={styles.menuTitle}>Help & Support</Text>
            <ChevronRight size={17} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <LogOut size={18} color={COLORS.danger} style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={activeModal === 'edit'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Full Name</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} />

            <Text style={styles.inputLabel}>Phone Number</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

            <Text style={styles.inputLabel}>Base Address / City</Text>
            <TextInput style={styles.input} value={address} onChangeText={setAddress} />

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={loading}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>Save Changes</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Availability Settings Modal */}
      <Modal visible={activeModal === 'availability'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Availability & Distance</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Available for New Tasks</Text>
                <Text style={styles.switchSub}>Turn off if busy or offline</Text>
              </View>
              <Switch value={isAvailable} onValueChange={setIsAvailable} trackColor={{ true: COLORS.primary }} />
            </View>

            <Text style={styles.inputLabel}>Maximum Travel Radius</Text>
            <View style={styles.radiusRow}>
              {['5 km', '10 km', '15 km', '25 km'].map((dist) => (
                <TouchableOpacity
                  key={dist}
                  style={[styles.radiusChip, maxDistance === dist && styles.radiusChipActive]}
                  onPress={() => setMaxDistance(dist)}
                >
                  <Text style={[styles.radiusText, maxDistance === dist && styles.radiusTextActive]}>
                    {dist}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.saveText}>Save Settings</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Vehicle Type Modal */}
      <Modal visible={activeModal === 'vehicle'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Vehicle Type</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8 }}>
              {['Two-wheeler', 'Bicycle', 'Car / Van', 'Walking'].map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.vehicleOption, vehicleType === v && styles.vehicleOptionActive]}
                  onPress={() => setVehicleType(v)}
                >
                  <Text style={[styles.vehicleText, vehicleType === v && styles.vehicleTextActive]}>
                    {v}
                  </Text>
                  {vehicleType === v && <CheckCircle2 size={18} color={COLORS.primary} />}
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={() => setActiveModal(null)}>
              <Text style={styles.saveText}>Confirm Vehicle</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={activeModal === 'password'} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Account Security</Text>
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
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    ...SHADOWS.sm,
  },
  avatarWrapper: {
    width: 78,
    height: 78,
    borderRadius: 39,
    position: 'relative',
    marginBottom: 10,
  },
  avatarImg: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 2.5,
    borderColor: '#15803D',
  },
  avatarVerifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#15803D',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    ...SHADOWS.sm,
  },
  avatarInitials: {
    fontSize: 28,
    fontWeight: '800',
    color: '#15803D',
  },
  volunteerName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#172033',
    textAlign: 'center',
  },
  volunteerIdText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
    marginBottom: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  roleBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  roleBadgeText: {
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
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    marginBottom: 12,
  },
  availText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#172033',
  },
  editProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#15803D',
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 20,
  },
  editProfileText: {
    color: '#15803D',
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    marginBottom: 6,
    paddingLeft: 4,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#172033',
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
  radiusRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  radiusChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  radiusChipActive: {
    backgroundColor: COLORS.primary,
  },
  radiusText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  radiusTextActive: {
    color: '#FFFFFF',
  },
  vehicleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  vehicleOptionActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#BBF7D0',
  },
  vehicleText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  vehicleTextActive: {
    color: COLORS.primaryDark,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 6,
  },
});
