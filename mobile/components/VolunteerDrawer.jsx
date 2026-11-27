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
  Switch,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Home,
  Compass,
  ClipboardList,
  QrCode,
  Map,
  History,
  Bell,
  BarChart2,
  Award,
  Clock,
  User,
  HelpCircle,
  Info,
  LogOut,
  X,
  CheckCircle2,
  ChevronRight,
  Phone,
  Mail,
  ShieldCheck,
  Truck,
  HeartHandshake,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useVolunteerDrawer } from '../context/VolunteerDrawerContext';
import { volunteerService } from '../services/volunteerService';
import { notificationService } from '../services/notificationService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.84, 330);

export default function VolunteerDrawer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const {
    isDrawerOpen,
    closeDrawer,
    activeDrawerModal,
    openDrawerModal,
    closeDrawerModal,
  } = useVolunteerDrawer();

  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [modalVisible, setModalVisible] = useState(false);

  const [activeTasksCount, setActiveTasksCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tasksList, setTasksList] = useState([]);
  const [isAvailable, setIsAvailable] = useState(user?.availabilityStatus !== 'offline');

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
    if (user?.role !== 'volunteer') return;
    try {
      const [tasksRes, notifRes] = await Promise.all([
        volunteerService.getMyTasks().catch(() => ({ tasks: [] })),
        notificationService.getMyNotifications().catch(() => ({ unreadCount: 0 })),
      ]);
      const tasks = tasksRes?.tasks || [];
      setTasksList(tasks);
      const active = tasks.filter((t) =>
        ['ACCEPTED', 'PICKED_UP'].includes(t.status)
      ).length;
      setActiveTasksCount(active);
      setUnreadCount(notifRes?.unreadCount || 0);
    } catch (e) {}
  };

  if (user?.role !== 'volunteer') return null;

  const volunteerName = user?.name || 'Aarav Mehta';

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
      title: 'MISSIONS',
      items: [
        { label: 'Dashboard', icon: Home, onPress: () => navigateTo('/(tabs)') },
        { label: 'Available Tasks', icon: Compass, onPress: () => navigateTo('/(tabs)/donations') },
        {
          label: 'My Active Tasks',
          icon: ClipboardList,
          badge: activeTasksCount > 0 ? activeTasksCount : null,
          onPress: () => navigateTo('/(tabs)/activity'),
        },
        {
          label: 'QR Scanner',
          icon: QrCode,
          onPress: () => navigateTo('/qr-scanner'),
        },
        {
          label: 'Route Tracking',
          icon: Map,
          onPress: () => navigateTo('/route-tracking'),
        },
        {
          label: 'Delivery History',
          icon: History,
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
      title: 'CONTRIBUTION',
      items: [
        { label: 'My Impact', icon: BarChart2, onPress: () => navigateTo('/(tabs)/impact') },
        { label: 'Achievements', icon: Award, onPress: () => openDrawerModal('achievements') },
        { label: 'Leaderboard', icon: User, onPress: () => openDrawerModal('leaderboard') },
        { label: 'Availability Settings', icon: Clock, onPress: () => openDrawerModal('availability') },
      ],
    },
    {
      title: 'ACCOUNT & SUPPORT',
      items: [
        { label: 'Profile', icon: User, onPress: () => navigateTo('/(tabs)/profile') },
        { label: 'Help & Support', icon: HelpCircle, onPress: () => openDrawerModal('help') },
        { label: 'About BhojanSeva', icon: Info, onPress: () => openDrawerModal('about') },
        { label: 'Logout', icon: LogOut, isDanger: true, onPress: handleLogout },
      ],
    },
  ];

  const activeMissions = tasksList.filter((t) =>
    ['ACCEPTED', 'PICKED_UP'].includes(t.status)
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

              <View style={styles.volunteerRow}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitials}>
                    {volunteerName.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.volunteerNameText} numberOfLines={1}>
                    {volunteerName}
                  </Text>
                  <View style={styles.badgesRow}>
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>VOLUNTEER</Text>
                    </View>
                    <View style={styles.verifiedBadge}>
                      <CheckCircle2 size={11} color="#DCFCE7" style={{ marginRight: 3 }} />
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  </View>
                </View>
              </View>

              <Text style={styles.motivationalLine}>
                "You're not just delivering food. You're delivering kindness."
              </Text>
            </View>

            {/* Menu Sections List */}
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

      {/* Operations & Info Modals */}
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
                {activeDrawerModal === 'scannerInfo' && 'QR Verification System'}
                {activeDrawerModal === 'routeInfo' && 'Route & Live Navigation'}
                {activeDrawerModal === 'achievements' && 'Volunteer Achievements'}
                {activeDrawerModal === 'availability' && 'Availability Settings'}
                {activeDrawerModal === 'help' && 'Volunteer Help & Support'}
                {activeDrawerModal === 'about' && 'About BhojanSeva'}
              </Text>
              <TouchableOpacity onPress={closeDrawerModal} style={styles.infoCloseBtn}>
                <X size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {activeDrawerModal === 'scannerInfo' && (
                <View>
                  <View style={styles.infoCard}>
                    <QrCode size={28} color={COLORS.primary} style={{ marginBottom: 8 }} />
                    <Text style={styles.infoCardTitle}>QR Pass Workflow</Text>
                    <Text style={styles.infoCardSub}>
                      When you accept a mission, your dynamic Pickup Pass QR will be generated automatically. Show it to the donor to confirm food collection. After pickup, your Delivery Pass QR activates for the NGO verification!
                    </Text>
                  </View>
                  {activeMissions.length > 0 ? (
                    <TouchableOpacity
                      style={styles.infoActionBtn}
                      onPress={() => {
                        closeDrawerModal();
                        router.push(`/task/${activeMissions[0]._id}`);
                      }}
                    >
                      <Text style={styles.infoActionText}>Open Active Mission QR</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.infoActionBtn}
                      onPress={() => {
                        closeDrawerModal();
                        router.push('/(tabs)/donations');
                      }}
                    >
                      <Text style={styles.infoActionText}>Explore Open Tasks</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {activeDrawerModal === 'routeInfo' && (
                <View>
                  <View style={styles.infoCard}>
                    <Map size={28} color={COLORS.primary} style={{ marginBottom: 8 }} />
                    <Text style={styles.infoCardTitle}>Turn-by-Turn Delivery Route</Text>
                    <Text style={styles.infoCardSub}>
                      Live location route guidance activates automatically once you accept an assignment or begin transit.
                    </Text>
                  </View>
                  {activeMissions.length > 0 && (
                    <TouchableOpacity
                      style={styles.infoActionBtn}
                      onPress={() => {
                        closeDrawerModal();
                        router.push(`/task/${activeMissions[0]._id}`);
                      }}
                    >
                      <Text style={styles.infoActionText}>View Current Route</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {activeDrawerModal === 'achievements' && (
                <View style={styles.achievementGrid}>
                  {[
                    { title: 'First Rescue', icon: Award, desc: 'Completed 1st food rescue' },
                    { title: '10 Deliveries', icon: Truck, desc: 'Safe food delivery to NGOs' },
                    { title: '50 Meals Shared', icon: HeartHandshake, desc: '50+ meals delivered' },
                    { title: 'Community Hero', icon: ShieldCheck, desc: 'Top local food champion' },
                  ].map((ach, idx) => {
                    const AchIcon = ach.icon;
                    return (
                      <View key={idx} style={styles.achCard}>
                        <View style={styles.achIconCircle}>
                          <AchIcon size={20} color={COLORS.primary} />
                        </View>
                        <Text style={styles.achTitle}>{ach.title}</Text>
                        <Text style={styles.achDesc}>{ach.desc}</Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {activeDrawerModal === 'leaderboard' && (
                <View>
                  <View style={styles.infoCard}>
                    <Text style={styles.infoCardTitle}>Community Leaderboard</Text>
                    <Text style={styles.infoCardSub}>
                      Honoring active food rescue heroes in our community this month.
                    </Text>
                  </View>
                  {[
                    { rank: 1, name: 'Aarav Mehta (You)', points: 1450, deliveries: 90, badge: '🥇' },
                    { rank: 2, name: 'Priya Sharma', points: 1220, deliveries: 76, badge: '🥈' },
                    { rank: 3, name: 'Rahul Varma', points: 980, deliveries: 61, badge: '🥉' },
                    { rank: 4, name: 'Sneha Patel', points: 840, deliveries: 52, badge: '⭐' },
                    { rank: 5, name: 'Devendra K.', points: 710, deliveries: 44, badge: '⭐' },
                  ].map((lead) => (
                    <View key={lead.rank} style={styles.leaderboardRow}>
                      <Text style={styles.rankBadge}>{lead.badge}</Text>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.leaderName}>{lead.name}</Text>
                        <Text style={styles.leaderSub}>
                          {lead.deliveries} deliveries • {lead.points} impact pts
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {activeDrawerModal === 'availability' && (
                <View style={styles.infoCard}>
                  <View style={styles.switchRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.switchTitle}>Available for Food Missions</Text>
                      <Text style={styles.switchSub}>
                        {isAvailable ? 'Receiving urgent nearby tasks' : 'Paused — not assigned new tasks'}
                      </Text>
                    </View>
                    <Switch
                      value={isAvailable}
                      onValueChange={setIsAvailable}
                      trackColor={{ true: COLORS.primary }}
                    />
                  </View>
                </View>
              )}

              {activeDrawerModal === 'help' && (
                <View>
                  <View style={styles.infoCard}>
                    <Text style={styles.infoCardTitle}>Volunteer Support Desk</Text>
                    <Text style={styles.infoCardSub}>
                      Facing an issue at pickup, need to coordinate with an NGO, or experienced transit delay? Reach out immediately.
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.contactRow}
                    onPress={() => Linking.openURL('tel:+911800123456')}
                  >
                    <Phone size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
                    <Text style={styles.contactText}>+91 1800-123-456 (Urgent Helpline)</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.contactRow}
                    onPress={() => Linking.openURL('mailto:volunteers@bhojanseva.org')}
                  >
                    <Mail size={18} color={COLORS.primary} style={{ marginRight: 10 }} />
                    <Text style={styles.contactText}>volunteers@bhojanseva.org</Text>
                  </TouchableOpacity>
                </View>
              )}

              {activeDrawerModal === 'about' && (
                <View style={styles.infoCard}>
                  <Text style={styles.infoCardTitle}>BhojanSeva</Text>
                  <Text style={styles.infoCardSub}>
                    "Save Food. Share Happiness. Serve Humanity."
                  </Text>
                  <Text style={[styles.infoCardSub, { marginTop: 8 }]}>
                    BhojanSeva bridges food donors, passionate volunteers, and community NGOs to ensure no edible meal is wasted.
                  </Text>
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
  volunteerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  volunteerNameText: {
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
  roleBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  roleBadgeText: {
    color: COLORS.primaryDark,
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
    lineHeight: 17,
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
  achievementGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 6,
  },
  achCard: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
  },
  achIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  achTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  achDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  switchSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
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
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  rankBadge: {
    fontSize: 20,
  },
  leaderName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#172033',
  },
  leaderSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
});
