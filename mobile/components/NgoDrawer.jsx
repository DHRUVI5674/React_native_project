import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Alert,
  Animated,
  Dimensions,
  Image,
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  Utensils,
  ClipboardList,
  Bell,
  History,
  Truck,
  Users,
  CalendarClock,
  BarChart2,
  Calendar,
  ShieldCheck,
  User,
  Settings,
  HelpCircle,
  LogOut,
  X,
  CheckCircle2,
  ChevronRight,
  Phone,
  Mail,
  HeartHandshake,
  QrCode,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useNgoDrawer } from '../context/NgoDrawerContext';
import { requestService } from '../services/requestService';
import { notificationService } from '../services/notificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.84, 330);

export default function NgoDrawer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const {
    isDrawerOpen,
    closeDrawer,
    activeDrawerModal,
    openDrawerModal,
    closeDrawerModal,
  } = useNgoDrawer();

  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [modalVisible, setModalVisible] = useState(false);

  const [pendingCount, setPendingCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [requestsList, setRequestsList] = useState([]);

  useEffect(() => {
    if (isDrawerOpen) {
      setModalVisible(true);
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
      fetchCounts();
    } else if (modalVisible) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -DRAWER_WIDTH,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => setModalVisible(false));
    }
  }, [isDrawerOpen]);

  const fetchCounts = async () => {
    if (user?.role !== 'recipient') return;
    try {
      const [reqRes, notifRes] = await Promise.all([
        requestService.getMyRequests().catch(() => ({ requests: [] })),
        notificationService.getMyNotifications().catch(() => ({ unreadCount: 0 })),
      ]);
      const reqs = reqRes?.requests || [];
      setRequestsList(reqs);
      const pending = reqs.filter((r) =>
        ['PENDING', 'ACCEPTED', 'ASSIGNED', 'PICKED_UP'].includes(r.status)
      ).length;
      setPendingCount(pending);
      setUnreadCount(notifRes?.unreadCount || 0);
    } catch (e) {}
  };

  if (user?.role !== 'recipient') return null;

  const orgName = user?.organizationName || user?.name || 'Sneha Foundation';

  const navigateTo = (route) => {
    closeDrawer();
    setTimeout(() => {
      router.push(route);
    }, 120);
  };

  const handleLogout = () => {
    closeDrawer();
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

  const menuSections = [
    {
      title: 'MAIN',
      items: [
        { label: 'Home', icon: Home, onPress: () => navigateTo('/(tabs)') },
        { label: 'Browse Available Food', icon: Utensils, onPress: () => navigateTo('/(tabs)/donations') },
        {
          label: 'My Food Requests',
          icon: ClipboardList,
          badge: pendingCount > 0 ? pendingCount : null,
          onPress: () => navigateTo('/(tabs)/activity'),
        },
        {
          label: 'Notifications',
          icon: Bell,
          badge: unreadCount > 0 ? unreadCount : null,
          badgeColor: COLORS.danger,
          onPress: () => navigateTo('/(tabs)/notifications'),
        },
      ],
    },
    {
      title: 'OPERATIONS',
      items: [
        { label: 'Verify Delivery (QR Scanner)', icon: QrCode, onPress: () => navigateTo('/qr-scanner') },
        { label: 'Collection History', icon: History, onPress: () => navigateTo('/(tabs)/activity') },
        { label: 'Distribution Management', icon: Truck, onPress: () => openDrawerModal('distribution') },
        { label: 'Beneficiary Management', icon: Users, onPress: () => openDrawerModal('beneficiaries') },
        { label: 'Pickup Schedule', icon: CalendarClock, onPress: () => openDrawerModal('schedule') },
      ],
    },
    {
      title: 'COMMUNITY',
      items: [
        { label: 'Community Impact', icon: BarChart2, onPress: () => navigateTo('/(tabs)/impact') },
        { label: 'Events & Activities', icon: Calendar, onPress: () => openDrawerModal('events') },
        { label: 'Food Safety Guidelines', icon: ShieldCheck, onPress: () => openDrawerModal('safety') },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { label: 'My Profile', icon: User, onPress: () => navigateTo('/(tabs)/profile') },
        { label: 'Settings', icon: Settings, onPress: () => navigateTo('/(tabs)/profile') },
        { label: 'Help & Support', icon: HelpCircle, onPress: () => openDrawerModal('help') },
        { label: 'Logout', icon: LogOut, isDanger: true, onPress: handleLogout },
      ],
    },
  ];

  const activePickups = requestsList.filter((r) =>
    ['ACCEPTED', 'ASSIGNED', 'PICKED_UP'].includes(r.status)
  );
  const completedCollections = requestsList.filter((r) => r.status === 'DELIVERED');
  const totalPeopleServed = completedCollections.reduce(
    (sum, r) => sum + (r.peopleToFeed || 0),
    0
  );

  return (
    <>
      <Modal
        visible={modalVisible}
        transparent
        animationType="none"
        onRequestClose={closeDrawer}
      >
        <View style={styles.overlayRoot}>
          <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
            <TouchableOpacity style={StyleSheet.absoluteFill} onPress={closeDrawer} activeOpacity={1} />
          </Animated.View>

          <Animated.View
            style={[
              styles.drawerPanel,
              {
                width: DRAWER_WIDTH,
                paddingTop: insets.top + SPACING.md,
                paddingBottom: Math.max(insets.bottom, SPACING.md),
                transform: [{ translateX: slideAnim }],
              },
            ]}
          >
            {/* Drawer Header */}
            <View style={styles.drawerHeader}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={closeDrawer}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={styles.orgRow}>
                <View style={styles.logoCircle}>
                  <Image
                    source={require('../assets/bhojanseva-logo.png')}
                    style={styles.logoImg}
                    resizeMode="contain"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.orgName} numberOfLines={1}>
                    {orgName}
                  </Text>
                  <View style={styles.badgesRow}>
                    <View style={styles.ngoRoleBadge}>
                      <Text style={styles.ngoRoleText}>RECIPIENT NGO</Text>
                    </View>
                    <View style={styles.verifiedBadge}>
                      <CheckCircle2 size={11} color="#DCFCE7" style={{ marginRight: 3 }} />
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  </View>
                </View>
              </View>

              <Text style={styles.motivationalLine}>
                "Serving communities, one meal at a time."
              </Text>
            </View>

            {/* Menu List */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.menuScroll}
            >
              {menuSections.map((section) => (
                <View key={section.title} style={styles.sectionBlock}>
                  <Text style={styles.sectionLabel}>{section.title}</Text>
                  {section.items.map((item) => {
                    const IconComp = item.icon;
                    return (
                      <TouchableOpacity
                        key={item.label}
                        style={[styles.menuItem, item.isDanger && styles.menuItemDanger]}
                        onPress={item.onPress}
                        activeOpacity={0.75}
                      >
                        <View
                          style={[
                            styles.menuIconBox,
                            item.isDanger && { backgroundColor: '#FEE2E2' },
                          ]}
                        >
                          <IconComp
                            size={18}
                            color={item.isDanger ? '#DC2626' : COLORS.primary}
                          />
                        </View>
                        <Text
                          style={[
                            styles.menuLabel,
                            item.isDanger && { color: '#DC2626', fontWeight: '700' },
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                        {item.badge ? (
                          <View
                            style={[
                              styles.countBadge,
                              item.badgeColor && { backgroundColor: item.badgeColor },
                            ]}
                          >
                            <Text style={styles.countBadgeText}>{item.badge}</Text>
                          </View>
                        ) : (
                          <ChevronRight
                            size={16}
                            color={item.isDanger ? '#FCA5A5' : COLORS.textMuted}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* Operations / Info Modals */}
      <Modal
        visible={Boolean(activeDrawerModal)}
        transparent
        animationType="slide"
        onRequestClose={closeDrawerModal}
      >
        <View style={styles.infoModalBackdrop}>
          <View style={[styles.infoModalSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>
                {activeDrawerModal === 'schedule' && 'Upcoming Pickup Schedule'}
                {activeDrawerModal === 'distribution' && 'Distribution Management'}
                {activeDrawerModal === 'beneficiaries' && 'Beneficiary Management'}
                {activeDrawerModal === 'events' && 'Events & Community Drives'}
                {activeDrawerModal === 'safety' && 'NGO Food Safety Guidelines'}
                {activeDrawerModal === 'help' && 'Help & NGO Support'}
              </Text>
              <TouchableOpacity onPress={closeDrawerModal} style={styles.infoCloseBtn}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {activeDrawerModal === 'schedule' && (
                <View>
                  {activePickups.length === 0 ? (
                    <Text style={styles.infoEmptyText}>
                      No active pickups scheduled right now. Browse available food to request a collection!
                    </Text>
                  ) : (
                    activePickups.map((req) => (
                      <TouchableOpacity
                        key={req._id}
                        style={styles.infoCard}
                        onPress={() => {
                          closeDrawerModal();
                          if (req.donation?._id) router.push(`/donation/${req.donation._id}`);
                        }}
                      >
                        <Text style={styles.infoCardTitle}>{req.donation?.title || 'Food Collection'}</Text>
                        <Text style={styles.infoCardSub}>
                          Donor: {req.donation?.donor?.organizationName || req.donation?.donor?.name || 'Local Donor'}
                        </Text>
                        <Text style={styles.infoCardMeta}>
                          Status: {req.status} • Qty: {req.requestedQuantity} {req.donation?.unit || 'servings'}
                        </Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              )}

              {activeDrawerModal === 'distribution' && (
                <View style={styles.infoCard}>
                  <HeartHandshake size={28} color={COLORS.primary} style={{ marginBottom: 8 }} />
                  <Text style={styles.infoCardTitle}>Completed Distributions: {completedCollections.length}</Text>
                  <Text style={styles.infoCardSub}>
                    Total people nourished through your verified collections: {totalPeopleServed}.
                  </Text>
                  <TouchableOpacity
                    style={styles.infoActionBtn}
                    onPress={() => {
                      closeDrawerModal();
                      router.push('/(tabs)/impact');
                    }}
                  >
                    <Text style={styles.infoActionText}>View Full Community Impact</Text>
                  </TouchableOpacity>
                </View>
              )}

              {activeDrawerModal === 'beneficiaries' && (
                <View style={styles.infoCard}>
                  <Users size={28} color={COLORS.primary} style={{ marginBottom: 8 }} />
                  <Text style={styles.infoCardTitle}>{orgName} Beneficiary Reach</Text>
                  <Text style={styles.infoCardSub}>
                    Active Service Area: {user?.address || 'Ahmedabad Community Network'}
                  </Text>
                  <Text style={styles.infoCardSub}>
                    People Served via BhojanSeva: {totalPeopleServed} individuals
                  </Text>
                </View>
              )}

              {activeDrawerModal === 'events' && (
                <View style={styles.infoCard}>
                  <Calendar size={28} color={COLORS.primary} style={{ marginBottom: 8 }} />
                  <Text style={styles.infoCardTitle}>Community Food Drives</Text>
                  <Text style={styles.infoCardSub}>
                    Stay updated on upcoming local hunger-relief drives and partner events on the Community Impact tab.
                  </Text>
                  <TouchableOpacity
                    style={styles.infoActionBtn}
                    onPress={() => {
                      closeDrawerModal();
                      router.push('/(tabs)/impact');
                    }}
                  >
                    <Text style={styles.infoActionText}>Explore Impact & Events</Text>
                  </TouchableOpacity>
                </View>
              )}

              {activeDrawerModal === 'safety' && (
                <View style={styles.safetyList}>
                  {[
                    'Inspect food temperature, aroma, and sealed packaging at pickup.',
                    'Transport cooked meals in insulated containers below 5°C or above 60°C.',
                    'Distribute perishable cooked food within 2 hours of collection.',
                    'Log collection and distribution completion promptly in BhojanSeva.',
                  ].map((tip, idx) => (
                    <View key={idx} style={styles.safetyRow}>
                      <CheckCircle2 size={18} color={COLORS.primary} style={{ marginRight: 10, marginTop: 2 }} />
                      <Text style={styles.safetyText}>{tip}</Text>
                    </View>
                  ))}
                </View>
              )}

              {activeDrawerModal === 'help' && (
                <View>
                  <View style={styles.infoCard}>
                    <Text style={styles.infoCardTitle}>NGO Partner Support</Text>
                    <Text style={styles.infoCardSub}>
                      Need assistance with a pickup, volunteer assignment, or verification? Reach our 24/7 food rescue desk.
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.contactRow}
                    onPress={() => Linking.openURL('tel:+911800123456')}
                  >
                    <Phone size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
                    <Text style={styles.contactText}>+91 1800-123-456 (Helpline)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.contactRow}
                    onPress={() => Linking.openURL('mailto:support@bhojanseva.org')}
                  >
                    <Mail size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
                    <Text style={styles.contactText}>support@bhojanseva.org</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  drawerPanel: {
    backgroundColor: '#FFFFFF',
    height: '100%',
    ...SHADOWS.lg,
  },
  drawerHeader: {
    backgroundColor: COLORS.primaryDark,
    marginHorizontal: SPACING.sm,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  closeBtn: {
    alignSelf: 'flex-end',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  logoImg: {
    width: 36,
    height: 36,
  },
  orgName: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  ngoRoleBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  ngoRoleText: {
    color: '#2563EB',
    fontSize: 9.5,
    fontWeight: '800',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  verifiedText: {
    color: '#DCFCE7',
    fontSize: 10,
    fontWeight: '700',
  },
  motivationalLine: {
    color: '#DCFCE7',
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 12,
  },
  menuScroll: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.xl,
  },
  sectionBlock: {
    marginTop: SPACING.sm,
    marginBottom: 4,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: 6,
    marginLeft: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: RADIUS.lg,
    marginBottom: 2,
  },
  menuItemDanger: {
    marginTop: 4,
    backgroundColor: '#FEF2F2',
  },
  menuIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  menuLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  infoModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'flex-end',
  },
  infoModalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: SPACING.lg,
    maxHeight: '78%',
  },
  infoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  infoModalTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  infoCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoEmptyText: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    lineHeight: 20,
    paddingVertical: SPACING.md,
  },
  infoCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: SPACING.sm,
  },
  infoCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  infoCardSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  infoCardMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 6,
  },
  infoActionBtn: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 10,
    alignItems: 'center',
  },
  infoActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13.5,
  },
  safetyList: {
    gap: 12,
    paddingBottom: SPACING.md,
  },
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: RADIUS.lg,
  },
  safetyText: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    lineHeight: 19,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    padding: 14,
    borderRadius: RADIUS.lg,
    marginBottom: 10,
  },
  contactText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
});
