import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Check, Sparkles, Heart, MapPin, Clock, Users, Truck, Star, ArrowRight } from 'lucide-react-native';
import Svg, { Circle, Rect, Path } from 'react-native-svg';
import { volunteerService } from '../services/volunteerService';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&auto=format&fit=crop&q=80';

export default function DeliveryConfirmedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadReceipt = async () => {
      try {
        const tid = Array.isArray(params?.taskId) ? params.taskId[0] : params?.taskId;
        if (tid && tid !== 'undefined') {
          const res = await volunteerService.getMissionReceipt(tid);
          if (res?.receipt) {
            setReceipt(res.receipt);
          }
        }
      } catch (err) {
        console.warn('[DeliveryConfirmed] receipt error:', err.message);
      } finally {
        setLoading(false);
      }
    };
    loadReceipt();
  }, [params?.taskId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const foodTitle = receipt?.food?.title || 'Food Donation';
  const foodImg = receipt?.food?.images?.[0] || DEFAULT_FOOD_IMG;
  const donorName = receipt?.donor?.organizationName || receipt?.donor?.name || 'Generous Donor';
  const ngoName = receipt?.ngo?.organizationName || receipt?.ngo?.name || 'Local NGO';
  const volunteerName = receipt?.volunteer?.name || 'BhojanSeva Volunteer';
  const peopleServed = receipt?.food?.peopleServed || 15;
  const pickupTime = receipt?.timeline?.pickupVerifiedAt
    ? new Date(receipt.timeline.pickupVerifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—';
  const deliveryTime = receipt?.timeline?.deliveredAt
    ? new Date(receipt.timeline.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—';
  const deliveryDate = receipt?.timeline?.deliveredAt
    ? new Date(receipt.timeline.deliveredAt).toLocaleDateString()
    : new Date().toLocaleDateString();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Confetti illustration */}
        <Svg width={SCREEN_WIDTH} height={90} viewBox={`0 0 ${SCREEN_WIDTH} 90`}>
          <Circle cx={40} cy={30} r={5} fill="#F59E0B" />
          <Circle cx={85} cy={60} r={3.5} fill="#10B981" />
          <Rect x={110} y={20} width={7} height={7} fill="#3B82F6" transform="rotate(25 110 20)" />
          <Circle cx={150} cy={48} r={4} fill="#EC4899" />
          <Circle cx={SCREEN_WIDTH - 90} cy={25} r={4.5} fill="#10B981" />
          <Circle cx={SCREEN_WIDTH - 50} cy={58} r={3.5} fill="#8B5CF6" />
          <Rect x={SCREEN_WIDTH - 30} y={22} width={7} height={7} fill="#EF4444" transform="rotate(15)" />
          <Circle cx={200} cy={20} r={3} fill="#F59E0B" />
          <Circle cx={SCREEN_WIDTH - 160} cy={50} r={4} fill="#2563EB" />
        </Svg>

        {/* Big check */}
        <View style={styles.checkOuterGlow}>
          <View style={styles.checkCircle}>
            <Check size={44} color="#FFFFFF" strokeWidth={3.5} />
          </View>
        </View>

        <Text style={styles.heading}>Mission Completed! 🎉</Text>
        <Text style={styles.subheading}>
          One more meal saved. One more reason to smile.
        </Text>

        {/* Emotional Impact Statement */}
        <View style={styles.impactBadge}>
          <Heart size={16} color="#EC4899" style={{ marginRight: 7 }} />
          <Text style={styles.impactText}>
            ~{peopleServed} lives nourished through your effort today
          </Text>
        </View>

        {/* Food Image */}
        <View style={styles.foodImgCard}>
          <Image
            source={{ uri: foodImg }}
            style={styles.foodImg}
            resizeMode="cover"
          />
          <View style={styles.foodImgOverlay}>
            <Sparkles size={14} color="#FFFFFF" style={{ marginRight: 5 }} />
            <Text style={styles.foodImgLabel}>DELIVERED ✓</Text>
          </View>
        </View>

        {/* Delivery Receipt Card */}
        <View style={styles.receiptCard}>
          <View style={styles.receiptHeader}>
            <Text style={styles.receiptTitle}>Delivery Receipt</Text>
            <Text style={styles.receiptDate}>{deliveryDate}</Text>
          </View>

          <View style={styles.receiptDivider} />

          {/* Food */}
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Food</Text>
            <Text style={styles.receiptVal}>{foodTitle}</Text>
          </View>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Quantity</Text>
            <Text style={styles.receiptVal}>
              {receipt?.food?.quantity} {receipt?.food?.unit || 'servings'}
            </Text>
          </View>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Meals Served</Text>
            <Text style={styles.receiptVal}>~{peopleServed} people</Text>
          </View>

          <View style={styles.receiptDivider} />

          {/* Parties */}
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Donor</Text>
            <Text style={styles.receiptVal}>{donorName}</Text>
          </View>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>NGO</Text>
            <Text style={styles.receiptVal}>{ngoName}</Text>
          </View>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Volunteer</Text>
            <Text style={styles.receiptVal}>{volunteerName}</Text>
          </View>

          <View style={styles.receiptDivider} />

          {/* Timeline */}
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Pickup Verified</Text>
            <Text style={styles.receiptVal}>{pickupTime}</Text>
          </View>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>Delivery Verified</Text>
            <Text style={styles.receiptVal}>{deliveryTime}</Text>
          </View>

          {receipt?.distance && (
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Distance</Text>
              <Text style={styles.receiptVal}>{receipt.distance}</Text>
            </View>
          )}

          {/* Verification status */}
          <View style={styles.verifiedBadge}>
            <Check size={13} color={COLORS.primary} style={{ marginRight: 5 }} />
            <Text style={styles.verifiedText}>Verified by QR — Pickup & Delivery Authenticated</Text>
          </View>
        </View>

        {/* Mission ID */}
        {receipt?.missionId && (
          <Text style={styles.missionId}>Mission ID: {receipt.missionId.toString().slice(-8).toUpperCase()}</Text>
        )}

        {/* Emotional child photo */}
        <View style={styles.photoContainer}>
          <Image
            source={{
              uri: 'https://images.unsplash.com/photo-1543332164-6e82f355badc?w=900&auto=format&fit=crop&q=80',
            }}
            style={styles.heroChildImg}
            resizeMode="cover"
          />
        </View>
        <Text style={styles.quoteText}>
          "Every meal shared is a promise kept — that no child sleeps hungry tonight."
        </Text>

        {/* CTA Buttons */}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.88}
        >
          <Text style={styles.primaryBtnText}>Back to Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.push('/(tabs)/impact')}
          activeOpacity={0.88}
        >
          <Star size={15} color={COLORS.primary} style={{ marginRight: 6 }} />
          <Text style={styles.secondaryBtnText}>View My Impact</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.textLink}
          onPress={() => router.push('/(tabs)/activity')}
          activeOpacity={0.7}
        >
          <Text style={styles.textLinkText}>Mission History</Text>
          <ArrowRight size={14} color={COLORS.primary} />
        </TouchableOpacity>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { alignItems: 'center', paddingHorizontal: SPACING.md, paddingBottom: 32 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  checkOuterGlow: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: 'rgba(21, 128, 61, 0.15)',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 14,
  },
  checkCircle: {
    width: 76, height: 76, borderRadius: 38,
    backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center',
    ...SHADOWS.md,
  },

  heading: {
    fontSize: 24, fontWeight: '900',
    color: COLORS.textPrimary, textAlign: 'center', marginBottom: 6,
  },
  subheading: {
    fontSize: 14.5, color: COLORS.textSecondary,
    textAlign: 'center', lineHeight: 20, marginBottom: 14,
    paddingHorizontal: 10,
  },
  impactBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FDF2F8', borderRadius: RADIUS.full,
    paddingHorizontal: 14, paddingVertical: 7,
    marginBottom: 18, borderWidth: 1, borderColor: '#FBCFE8',
  },
  impactText: { fontSize: 13, fontWeight: '700', color: '#9D174D' },

  foodImgCard: {
    width: SCREEN_WIDTH - 32,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    marginBottom: 18,
    ...SHADOWS.md,
  },
  foodImg: { width: '100%', height: 180 },
  foodImgOverlay: {
    position: 'absolute', bottom: 10, left: 10,
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  foodImgLabel: { color: '#FFF', fontSize: 11, fontWeight: '800' },

  receiptCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: 10,
    ...SHADOWS.md,
  },
  receiptHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8,
  },
  receiptTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  receiptDate: { fontSize: 11.5, color: COLORS.textMuted, fontWeight: '600' },
  receiptDivider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 10 },
  receiptRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginBottom: 6,
  },
  receiptKey: { fontSize: 12.5, color: COLORS.textMuted, fontWeight: '600' },
  receiptVal: { fontSize: 12.5, color: COLORS.textPrimary, fontWeight: '700', maxWidth: '55%', textAlign: 'right' },
  verifiedBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#DCFCE7', borderRadius: 8,
    padding: 8, marginTop: 8,
  },
  verifiedText: { fontSize: 11.5, color: COLORS.primaryDark, fontWeight: '600', flex: 1 },

  missionId: { fontSize: 11, color: COLORS.textMuted, marginBottom: 14, fontFamily: 'monospace' },

  photoContainer: {
    width: SCREEN_WIDTH - 32,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
    marginBottom: 10,
    ...SHADOWS.sm,
  },
  heroChildImg: { width: '100%', height: 160 },
  quoteText: {
    fontSize: 13, color: COLORS.textSecondary,
    textAlign: 'center', fontStyle: 'italic',
    lineHeight: 19, paddingHorizontal: 10, marginBottom: 22,
  },

  primaryBtn: {
    width: '100%', backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full, paddingVertical: 14,
    alignItems: 'center', marginBottom: 10, ...SHADOWS.md,
  },
  primaryBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#DCFCE7', borderRadius: RADIUS.full,
    paddingVertical: 13, marginBottom: 10,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  secondaryBtnText: { color: COLORS.primaryDark, fontSize: 14, fontWeight: '700' },
  textLink: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10,
  },
  textLinkText: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary, marginRight: 4 },
});
