import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Animated,
  Dimensions,
  Alert,
} from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  Utensils,
  Inbox,
  Bell,
  Clock,
  Calendar,
  ShieldCheck,
  HelpCircle,
  Settings,
  LogOut,
  X,
  ChevronRight,
  CheckCircle2,
  Phone,
  Mail,
  AlertTriangle,
  Info,
  BarChart2,
  User,
  QrCode,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { useDonorDrawer } from '../context/DonorDrawerContext';
import { requestService } from '../services/requestService';
import { notificationService } from '../services/notificationService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.82, 340);

export default function DonorDrawer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const {
    isDrawerOpen,
    closeDrawer,
    activeDrawerModal,
    openDrawerModal,
    closeDrawerModal,
  } = useDonorDrawer();

  const [slideAnim] = useState(new Animated.Value(-DRAWER_WIDTH));
  const [fadeAnim] = useState(new Animated.Value(0));

  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (user?.role === 'donor') {
      // Fetch badges
      requestService.getIncomingRequests().then((res) => {
        const list = res?.requests || [];
        setPendingRequestsCount(list.filter((r) => r.status === 'PENDING').length);
      }).catch(() => {});

      notificationService.getMyNotifications().then((res) => {
        setUnreadCount(res?.unreadCount || 0);
      }).catch(() => {});
    }
  }, [user, isDrawerOpen]);

  useEffect(() => {
    if (isDrawerOpen) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -DRAWER_WIDTH,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isDrawerOpen]);

  const handleNavigate = (path) => {
    closeDrawer();
    setTimeout(() => {
      router.push(path);
    }, 150);
  };

  const handleLogout = () => {
    closeDrawer();
    Alert.alert(
      'Log Out',
      'Are you sure you want to sign out of BhojanSeva?',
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

  const getInitials = (name) => {
    if (!name) return 'BS';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  };

  const businessName = user?.organizationName || user?.name || 'Green Leaf Restaurant';
  const initials = getInitials(businessName);

  return (
    <>
      {/* Main Slide-in Drawer Modal */}
      <Modal
        visible={isDrawerOpen}
        transparent
        animationType="none"
        onRequestClose={closeDrawer}
      >
        <View style={styles.modalRoot}>
          {/* Backdrop */}
          <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={closeDrawer}
            />
          </Animated.View>

          {/* Drawer Body */}
          <Animated.View
            style={[
              styles.drawerContainer,
              {
                width: DRAWER_WIDTH,
                transform: [{ translateX: slideAnim }],
                paddingTop: insets.top + SPACING.md,
                paddingBottom: insets.bottom + SPACING.md,
              },
            ]}
          >
            {/* Header info */}
            <View style={styles.drawerHeader}>
              <View style={styles.avatarRow}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={closeDrawer}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              <Text style={styles.bizName} numberOfLines={1}>
                {businessName}
              </Text>

              <View style={styles.verifiedRow}>
                <View style={styles.verifiedBadge}>
                  <CheckCircle2 size={13} color={COLORS.primary} style={{ marginRight: 4 }} />
                  <Text style={styles.verifiedText}>Verified Donor</Text>
                </View>
                <Text style={styles.roleSubtext}>Partner since 2025</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Menu items */}
            <ScrollView
              style={styles.menuScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: SPACING.md }}
            >
              <Text style={styles.sectionLabel}>MENU</Text>

              {/* 1. Home */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Home size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.menuLabel}>Home</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 2. My Food */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/donations')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                  <Utensils size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.menuLabel}>My Food</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* Verify Volunteer Pickup (QR) */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/qr-scanner')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                  <QrCode size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.menuLabel}>Verify Volunteer Pickup (QR)</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 3. Incoming Requests */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/activity')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
                  <Inbox size={18} color="#D97706" />
                </View>
                <Text style={styles.menuLabel}>Incoming Requests</Text>
                {pendingRequestsCount > 0 ? (
                  <View style={styles.badgeOrange}>
                    <Text style={styles.badgeOrangeText}>{pendingRequestsCount}</Text>
                  </View>
                ) : (
                  <ChevronRight size={16} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>

              {/* 4. Notifications / Alerts */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/notifications')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#DBEAFE' }]}>
                  <Bell size={18} color="#2563EB" />
                </View>
                <Text style={styles.menuLabel}>Notifications / Alerts</Text>
                {unreadCount > 0 ? (
                  <View style={styles.badgeRed}>
                    <Text style={styles.badgeRedText}>{unreadCount}</Text>
                  </View>
                ) : (
                  <ChevronRight size={16} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>

              {/* 5. Donation History */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/donations')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#F1F5F9' }]}>
                  <Clock size={18} color={COLORS.textPrimary} />
                </View>
                <Text style={styles.menuLabel}>Donation History</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 6. Pickup Schedule */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => openDrawerModal('schedule')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#EDE9FE' }]}>
                  <Calendar size={18} color="#7C3AED" />
                </View>
                <Text style={styles.menuLabel}>Pickup Schedule</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 7. Impact */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/impact')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                  <BarChart2 size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.menuLabel}>Impact</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 8. Food Safety Guidelines */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => openDrawerModal('safety')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                  <ShieldCheck size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.menuLabel}>Food Safety Guidelines</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 9. Profile */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/profile')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#F1F5F9' }]}>
                  <User size={18} color={COLORS.textPrimary} />
                </View>
                <Text style={styles.menuLabel}>Profile</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 10. Settings */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => handleNavigate('/(tabs)/profile')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#F1F5F9' }]}>
                  <Settings size={18} color={COLORS.textPrimary} />
                </View>
                <Text style={styles.menuLabel}>Settings</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>

              {/* 11. Help & Support */}
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => openDrawerModal('support')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
                  <HelpCircle size={18} color="#0284C7" />
                </View>
                <Text style={styles.menuLabel}>Help & Support</Text>
                <ChevronRight size={16} color={COLORS.textMuted} />
              </TouchableOpacity>
            </ScrollView>

            {/* Logout Footer */}
            <View style={styles.drawerFooter}>
              <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <LogOut size={18} color={COLORS.danger} style={{ marginRight: 8 }} />
                <Text style={styles.logoutText}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>

      {/* MODAL 1: Food Safety Guidelines */}
      <Modal
        visible={activeDrawerModal === 'safety'}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeDrawerModal}
      >
        <View style={styles.infoModalContainer}>
          <View style={styles.infoModalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ShieldCheck size={22} color={COLORS.primary} style={{ marginRight: 8 }} />
              <Text style={styles.infoModalTitle}>Food Safety Guidelines</Text>
            </View>
            <TouchableOpacity onPress={closeDrawerModal} style={styles.infoModalClose}>
              <X size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.infoModalBody} showsVerticalScrollIndicator={false}>
            <View style={styles.guidelineCard}>
              <Text style={styles.guidelineTitle}>1. Preparation & Freshness Window</Text>
              <Text style={styles.guidelineText}>
                Cooked food must be distributed within 4 to 6 hours of preparation when kept at room temperature. For refrigerated storage (below 4°C), food may be donated within 24 hours.
              </Text>
            </View>

            <View style={styles.guidelineCard}>
              <Text style={styles.guidelineTitle}>2. Hygienic Packaging</Text>
              <Text style={styles.guidelineText}>
                Package food in clean, food-grade containers, disposable meal boxes, or foil trays. Liquid gravies and curries should have spill-proof seals.
              </Text>
            </View>

            <View style={styles.guidelineCard}>
              <Text style={styles.guidelineTitle}>3. Allergen Declarations</Text>
              <Text style={styles.guidelineText}>
                Always declare common allergens including peanuts, dairy, soy, gluten, and eggs to protect recipients and maintain transparent food safety records.
              </Text>
            </View>

            <View style={styles.guidelineCard}>
              <Text style={styles.guidelineTitle}>4. Prohibited Items</Text>
              <Text style={styles.guidelineText}>
                Do not donate expired packaged items, food left on open buffet tables for more than 4 hours, partially eaten meals, or food showing signs of spoilage or sour smell.
              </Text>
            </View>

            <View style={[styles.guidelineCard, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
              <Text style={[styles.guidelineTitle, { color: COLORS.primaryDark }]}>FSSAI & bhojanseva Pledge</Text>
              <Text style={[styles.guidelineText, { color: COLORS.primaryDark }]}>
                "Every meal shared must be safe, wholesome, and served with dignity."
              </Text>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* MODAL 2: Pickup Schedule */}
      <Modal
        visible={activeDrawerModal === 'schedule'}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeDrawerModal}
      >
        <View style={styles.infoModalContainer}>
          <View style={styles.infoModalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Calendar size={22} color="#7C3AED" style={{ marginRight: 8 }} />
              <Text style={styles.infoModalTitle}>Pickup Schedule</Text>
            </View>
            <TouchableOpacity onPress={closeDrawerModal} style={styles.infoModalClose}>
              <X size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.infoModalBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.scheduleSubtitle}>
              Scheduled volunteer pickups for your accepted donations.
            </Text>

            <View style={styles.scheduleCard}>
              <View style={styles.scheduleBadge}>
                <Clock size={12} color="#15803D" style={{ marginRight: 4 }} />
                <Text style={styles.scheduleBadgeText}>TODAY • 4:30 PM - 5:30 PM</Text>
              </View>
              <Text style={styles.scheduleItemTitle}>Fresh Vegetable Pulao & Raita</Text>
              <Text style={styles.scheduleItemDesc}>Quantity: 25 kg • 60 Servings</Text>
              <View style={styles.scheduleMeta}>
                <Text style={styles.scheduleMetaText}>Assigned Volunteer: Rohan Sharma</Text>
                <Text style={styles.scheduleMetaSub}>Contact: +91 98765 43003</Text>
              </View>
            </View>

            <View style={styles.scheduleCard}>
              <View style={[styles.scheduleBadge, { backgroundColor: '#FEF3C7' }]}>
                <Clock size={12} color="#B45309" style={{ marginRight: 4 }} />
                <Text style={[styles.scheduleBadgeText, { color: '#B45309' }]}>TOMORROW • 11:00 AM</Text>
              </View>
              <Text style={styles.scheduleItemTitle}>Fresh Bakery Bread & Buns</Text>
              <Text style={styles.scheduleItemDesc}>Quantity: 40 Packets • 80 Servings</Text>
              <View style={styles.scheduleMeta}>
                <Text style={styles.scheduleMetaText}>NGO: Sneha Child Care NGO</Text>
                <Text style={styles.scheduleMetaSub}>Pickup by NGO Transport</Text>
              </View>
            </View>

            <View style={styles.emptyNoteBox}>
              <Info size={16} color={COLORS.textSecondary} style={{ marginRight: 6 }} />
              <Text style={styles.emptyNoteText}>
                Pickups are coordinated automatically as soon as NGOs claim your food donation.
              </Text>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* MODAL 3: Help & Support */}
      <Modal
        visible={activeDrawerModal === 'support'}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeDrawerModal}
      >
        <View style={styles.infoModalContainer}>
          <View style={styles.infoModalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <HelpCircle size={22} color="#0284C7" style={{ marginRight: 8 }} />
              <Text style={styles.infoModalTitle}>Help & Support</Text>
            </View>
            <TouchableOpacity onPress={closeDrawerModal} style={styles.infoModalClose}>
              <X size={20} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.infoModalBody} showsVerticalScrollIndicator={false}>
            <Text style={styles.supportSubtitle}>
              We are here to support your food rescue mission 24/7.
            </Text>

            <View style={styles.supportActionCard}>
              <View style={[styles.iconBox, { backgroundColor: '#DCFCE7' }]}>
                <Phone size={20} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.supportActionTitle}>Donor Hotline</Text>
                <Text style={styles.supportActionSub}>+91 1800 246 526 (Toll Free)</Text>
              </View>
            </View>

            <View style={styles.supportActionCard}>
              <View style={[styles.iconBox, { backgroundColor: '#DBEAFE' }]}>
                <Mail size={20} color="#2563EB" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.supportActionTitle}>Email Support</Text>
                <Text style={styles.supportActionSub}>support@bhojanseva.org</Text>
              </View>
            </View>

            <View style={styles.faqCard}>
              <Text style={styles.faqQ}>Q: Who collects my donated food?</Text>
              <Text style={styles.faqA}>
                Verified local NGO representatives or trained BhojanSeva volunteers pick up the food from your registered pickup location during the agreed time window.
              </Text>
            </View>

            <View style={styles.faqCard}>
              <Text style={styles.faqQ}>Q: Can I edit or cancel a posted donation?</Text>
              <Text style={styles.faqA}>
                Yes, as long as the food has not been picked up by a volunteer, you can edit details or cancel the donation from My Food Donations screen.
              </Text>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  drawerContainer: {
    backgroundColor: COLORS.surface,
    height: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 16,
  },
  drawerHeader: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  avatarRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#DCFCE7',
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  closeBtn: {
    padding: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
  },
  bizName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  roleSubtext: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: SPACING.sm,
  },
  menuScroll: {
    flex: 1,
    paddingHorizontal: SPACING.sm,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 1,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
    paddingHorizontal: SPACING.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    marginBottom: 2,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  badgeOrange: {
    backgroundColor: '#F59E0B',
    borderRadius: RADIUS.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeOrangeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  badgeRed: {
    backgroundColor: '#DC2626',
    borderRadius: RADIUS.full,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeRedText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  drawerFooter: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: '#FEE2E2',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.danger,
  },
  // Sub-modal styles
  infoModalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  infoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  infoModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  infoModalClose: {
    padding: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
  },
  infoModalBody: {
    flex: 1,
    padding: SPACING.md,
  },
  guidelineCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  guidelineTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  guidelineText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  scheduleSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  scheduleCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  scheduleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    marginBottom: 6,
  },
  scheduleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803D',
  },
  scheduleItemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  scheduleItemDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  scheduleMeta: {
    backgroundColor: COLORS.surfaceAlt,
    padding: 8,
    borderRadius: RADIUS.sm,
  },
  scheduleMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  scheduleMetaSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  emptyNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
  },
  emptyNoteText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  supportSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  supportActionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  supportActionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  supportActionSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  faqCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  faqQ: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  faqA: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
});
