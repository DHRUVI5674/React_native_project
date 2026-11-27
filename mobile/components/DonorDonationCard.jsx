import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import {
  Clock,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Sparkles,
} from 'lucide-react-native';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../constants/theme';

// High quality curated food images matching categories
const DEFAULT_FOOD_IMAGES = {
  cooked_meals: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
  raw_ingredients: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&auto=format&fit=crop&q=80',
  packaged_food: 'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=600&auto=format&fit=crop&q=80',
  bakery_items: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80',
  fruits_vegetables: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=600&auto=format&fit=crop&q=80',
  beverages: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80',
  other: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=80',
};

export default function DonorDonationCard({ donation, onPress, style }) {
  const router = useRouter();

  if (!donation) return null;

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push(`/donation/${donation._id}`);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'AVAILABLE':
        return { label: 'Awaiting Collection', bg: '#FEF3C7', text: '#B45309' };
      case 'REQUESTED':
        return { label: 'Request Received', bg: '#FEF3C7', text: '#B45309' };
      case 'ACCEPTED':
        return { label: 'Request Accepted', bg: '#DBEAFE', text: '#1D4ED8' };
      case 'ASSIGNED':
        return { label: 'Volunteer Assigned', bg: '#EDE9FE', text: '#6D28D9' };
      case 'PICKED_UP':
        return { label: 'Collected', bg: '#DCFCE7', text: '#15803D' };
      case 'DELIVERED':
        return { label: 'Delivered', bg: '#DCFCE7', text: '#15803D' };
      case 'EXPIRED':
        return { label: 'Expired', bg: '#F1F5F9', text: '#64748B' };
      case 'CANCELLED':
        return { label: 'Cancelled', bg: '#FEE2E2', text: '#DC2626' };
      default:
        return { label: status, bg: '#F1F5F9', text: '#64748B' };
    }
  };

  const statusBadge = getStatusBadge(donation.status);

  // Determine image URI
  const imageUri =
    donation.images && donation.images.length > 0 && donation.images[0]
      ? donation.images[0]
      : DEFAULT_FOOD_IMAGES[donation.category] || DEFAULT_FOOD_IMAGES.cooked_meals;

  // Format date or pickup time
  const formatPickupTime = (dateStr) => {
    if (!dateStr) return 'Pickup by: 12:30 PM';
    try {
      const d = new Date(dateStr);
      const isToday = new Date().toDateString() === d.toDateString();
      if (isToday) {
        return `Pickup by: ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      }
      return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return 'Pickup scheduled';
    }
  };

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={handlePress}
      activeOpacity={0.88}
    >
      {/* Food thumbnail */}
      <Image
        source={{ uri: imageUri }}
        style={styles.foodThumb}
        resizeMode="cover"
      />

      {/* Card Info */}
      <View style={styles.cardInfo}>
        <View style={styles.topRow}>
          <Text style={styles.foodTitle} numberOfLines={1}>
            {donation.title || 'Fresh Surplus Food'}
          </Text>
          <ChevronRight size={18} color={COLORS.textMuted} />
        </View>

        <Text style={styles.quantitySubtitle}>
          {donation.quantity} {donation.unit || 'kg'} • {donation.peopleServed || donation.quantity * 2} servings
        </Text>

        <View style={styles.metaRow}>
          <View style={[styles.statusPill, { backgroundColor: statusBadge.bg }]}>
            <Text style={[styles.statusText, { color: statusBadge.text }]}>
              {statusBadge.label}
            </Text>
          </View>
        </View>

        <View style={styles.timeRow}>
          <Clock size={12} color={COLORS.textSecondary} style={{ marginRight: 4 }} />
          <Text style={styles.timeText}>{formatPickupTime(donation.expiryTime)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.sm + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#14532D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  foodThumb: {
    width: 76,
    height: 76,
    borderRadius: RADIUS.md,
    backgroundColor: '#F1F5F9',
  },
  cardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  foodTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 4,
  },
  quantitySubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  timeText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
});
