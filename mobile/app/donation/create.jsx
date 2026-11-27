import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import {
  ArrowLeft,
  Camera,
  Utensils,
  Package,
  ShieldCheck,
  MapPin,
  Clock,
  Info,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Check,
  Navigation,
} from 'lucide-react-native';
import { donationService } from '../../services/donationService';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../../constants/theme';

const CATEGORIES = [
  { id: 'cooked_meals', label: 'Cooked Food' },
  { id: 'raw_ingredients', label: 'Raw Staples' },
  { id: 'packaged_food', label: 'Packaged Food' },
  { id: 'bakery_items', label: 'Bakery' },
  { id: 'fruits_vegetables', label: 'Fruits & Veg' },
  { id: 'beverages', label: 'Beverages' },
];

const FOOD_TYPES = [
  { id: 'veg', label: 'Veg', color: '#15803D', bg: '#DCFCE7' },
  { id: 'non-veg', label: 'Non-Veg', color: '#B91C1C', bg: '#FEE2E2' },
  { id: 'vegan', label: 'Vegan', color: '#047857', bg: '#D1FAE5' },
];

const UNITS = ['kg', 'servings', 'packets', 'boxes', 'liters', 'items'];

const STORAGE_CONDITIONS = [
  'Room Temperature',
  'Refrigerated (4°C)',
  'Hot Insulated (65°C+)',
  'Frozen',
];

const PACKAGING_CONDITIONS = [
  'Disposable Meal Boxes',
  'Sealed Steel / Foil Trays',
  'Food-grade Bags',
  'Awaiting NGO Containers',
];

const ALLERGEN_OPTIONS = ['Dairy', 'Peanuts', 'Gluten', 'Soy', 'None'];

const EXPIRY_HOURS_OPTIONS = [
  { hours: 4, label: '4 Hours (Recommended)' },
  { hours: 8, label: '8 Hours' },
  { hours: 12, label: '12 Hours' },
  { hours: 24, label: '24 Hours' },
];

export default function CreateDonationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Section A: Food Information
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('cooked_meals');
  const [foodType, setFoodType] = useState('veg');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState('https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&auto=format&fit=crop&q=80');
  const [imageBase64, setImageBase64] = useState(null);

  // Section B: Quantity Details
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('kg');
  const [peopleServed, setPeopleServed] = useState('');

  // Section C: Food Safety
  const [storageCondition, setStorageCondition] = useState('Room Temperature');
  const [packagingCondition, setPackagingCondition] = useState('Disposable Meal Boxes');
  const [selectedAllergens, setSelectedAllergens] = useState(['None']);
  const [freshnessConfirmed, setFreshnessConfirmed] = useState(true);

  // Section D: Pickup Information
  const [pickupAddress, setPickupAddress] = useState(user?.address || 'SG Highway, Ahmedabad');
  const [contactPerson, setContactPerson] = useState(user?.name || 'Manager');
  const [contactNumber, setContactNumber] = useState(user?.phone || '+91 98765 43001');
  const [expiryHours, setExpiryHours] = useState(8);
  const [coordinates, setCoordinates] = useState([72.5714, 23.0225]);

  // Section E: Additional Information
  const [pickupInstructions, setPickupInstructions] = useState('');
  const [distributionRestrictions, setDistributionRestrictions] = useState('');

  // State
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handlePickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Denied', 'Camera roll permission is required to upload food photos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
        setImageBase64(`data:image/jpeg;base64,${result.assets[0].base64}`);
      }
    } catch (e) {
      console.warn('Image picker error:', e.message);
    }
  };

  const handleGetLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required to detect coordinates.');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (loc?.coords) {
        setCoordinates([loc.coords.longitude, loc.coords.latitude]);
        const geocode = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (geocode && geocode[0]) {
          const g = geocode[0];
          const addr = [g.name, g.street, g.city, g.region].filter(Boolean).join(', ');
          if (addr) setPickupAddress(addr);
        }
      }
    } catch (e) {
      Alert.alert('Location Error', 'Could not detect current GPS coordinates.');
    } finally {
      setLocating(false);
    }
  };

  const toggleAllergen = (item) => {
    if (item === 'None') {
      setSelectedAllergens(['None']);
      return;
    }
    const filtered = selectedAllergens.filter((a) => a !== 'None');
    if (filtered.includes(item)) {
      const next = filtered.filter((a) => a !== item);
      setSelectedAllergens(next.length === 0 ? ['None'] : next);
    } else {
      setSelectedAllergens([...filtered, item]);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError('Please provide a food name / title.');
      return;
    }
    if (!quantity.trim() || Number(quantity) <= 0) {
      setError('Please specify a valid food quantity.');
      return;
    }
    if (!pickupAddress.trim()) {
      setError('Please provide a pickup address.');
      return;
    }
    if (!freshnessConfirmed) {
      setError('Please confirm the food freshness and safety declaration.');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const expiryDate = new Date(Date.now() + expiryHours * 60 * 60 * 1000).toISOString();

      const calculatedServings = Number(peopleServed) || (unit === 'kg' ? Number(quantity) * 2.5 : Number(quantity));

      const notesParts = [
        pickupInstructions.trim(),
        `Storage: ${storageCondition}`,
        `Packaging: ${packagingCondition}`,
        distributionRestrictions.trim() ? `Restrictions: ${distributionRestrictions.trim()}` : '',
        `Contact: ${contactPerson} (${contactNumber})`,
      ].filter(Boolean).join(' | ');

      await donationService.createDonation({
        title: title.trim(),
        description: description.trim() || `${foodType.toUpperCase()} ${category.replace('_', ' ')}`,
        category,
        quantity: Number(quantity),
        unit,
        peopleServed: Math.max(1, Math.round(calculatedServings)),
        expiryTime: expiryDate,
        isVegetarian: foodType === 'veg' || foodType === 'vegan',
        allergens: selectedAllergens.filter((a) => a !== 'None'),
        pickupAddress: pickupAddress.trim(),
        pickupInstructions: notesParts,
        coordinates,
        images: imageBase64 ? [imageBase64] : [imageUri],
      });

      Alert.alert(
        'Donation Published! 🎉',
        'Your food donation is now active. Nearby NGOs will be notified immediately.',
        [
          {
            text: 'View My Donations',
            onPress: () => router.replace('/(tabs)/donations'),
          },
        ]
      );
    } catch (err) {
      setError(err.message || 'Failed to publish donation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeft size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Add Food Donation</Text>

        <TouchableOpacity
          style={styles.helpBtn}
          onPress={() =>
            Alert.alert(
              'Food Safety Info',
              'Please package cooked food within 4 hours of preparation and confirm hygiene standards.'
            )
          }
        >
          <HelpCircle size={20} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Food Photo Preview */}
        <View style={styles.photoContainer}>
          <Image
            source={{ uri: imageUri }}
            style={styles.heroPhoto}
            resizeMode="cover"
          />
          <TouchableOpacity style={styles.changePhotoBtn} onPress={handlePickImage}>
            <Camera size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.changePhotoText}>Change</Text>
          </TouchableOpacity>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <AlertCircle size={18} color={COLORS.danger} style={{ marginRight: 8 }} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* SECTION A: Food Information */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#DCFCE7' }]}>
              <Utensils size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.sectionHeading}>Food Information</Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Food Name <Text style={styles.requiredStar}>*</Text>
            </Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Vegetable Pulao, Paneer Masala"
              placeholderTextColor="#94A3B8"
              value={title}
              onChangeText={setTitle}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Category <Text style={styles.requiredStar}>*</Text>
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {CATEGORIES.map((c) => {
                const isSelected = category === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.pill, isSelected && styles.pillActive]}
                    onPress={() => setCategory(c.id)}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              Food Type <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.foodTypeRow}>
              {FOOD_TYPES.map((t) => {
                const isSelected = foodType === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.foodTypeChip,
                      isSelected && {
                        backgroundColor: t.bg,
                        borderColor: t.color,
                        borderWidth: 2,
                      },
                    ]}
                    onPress={() => setFoodType(t.id)}
                  >
                    {isSelected && (
                      <Check size={14} color={t.color} style={{ marginRight: 4 }} />
                    )}
                    <Text
                      style={[
                        styles.foodTypeText,
                        { color: isSelected ? t.color : COLORS.textSecondary },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Description (Optional)</Text>
            <TextInput
              style={[styles.textInput, styles.textArea]}
              placeholder="Freshly prepared, mild spices, contains basmati rice and vegetables..."
              placeholderTextColor="#94A3B8"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />
          </View>
        </View>

        {/* SECTION B: Quantity Details */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Package size={18} color="#D97706" />
            </View>
            <Text style={styles.sectionHeading}>Quantity Details</Text>
          </View>

          <View style={styles.rowTwoCol}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>
                Total Quantity <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. 25"
                placeholderTextColor="#94A3B8"
                value={quantity}
                onChangeText={setQuantity}
                keyboardType="numeric"
              />
            </View>

            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Unit</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 2 }}>
                {UNITS.map((u) => {
                  const isSel = unit === u;
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[styles.unitChip, isSel && styles.unitChipActive]}
                      onPress={() => setUnit(u)}
                    >
                      <Text style={[styles.unitChipText, isSel && styles.unitChipTextActive]}>
                        {u}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          <View style={[styles.fieldGroup, { marginTop: SPACING.sm }]}>
            <Text style={styles.label}>Estimated Servings</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. 60+ people"
              placeholderTextColor="#94A3B8"
              value={peopleServed}
              onChangeText={setPeopleServed}
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* SECTION C: Food Safety */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#DCFCE7' }]}>
              <ShieldCheck size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.sectionHeading}>Food Safety & Storage</Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Storage Condition</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {STORAGE_CONDITIONS.map((cond) => {
                const isSelected = storageCondition === cond;
                return (
                  <TouchableOpacity
                    key={cond}
                    style={[styles.pill, isSelected && styles.pillActive]}
                    onPress={() => setStorageCondition(cond)}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                      {cond}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Packaging Condition</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {PACKAGING_CONDITIONS.map((pack) => {
                const isSelected = packagingCondition === pack;
                return (
                  <TouchableOpacity
                    key={pack}
                    style={[styles.pill, isSelected && styles.pillActive]}
                    onPress={() => setPackagingCondition(pack)}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                      {pack}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Allergens Present</Text>
            <View style={styles.allergenRow}>
              {ALLERGEN_OPTIONS.map((a) => {
                const isChecked = selectedAllergens.includes(a);
                return (
                  <TouchableOpacity
                    key={a}
                    style={[styles.allergenChip, isChecked && styles.allergenChipActive]}
                    onPress={() => toggleAllergen(a)}
                  >
                    <Text
                      style={[
                        styles.allergenChipText,
                        isChecked && styles.allergenChipTextActive,
                      ]}
                    >
                      {a}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            style={styles.declarationRow}
            onPress={() => setFreshnessConfirmed(!freshnessConfirmed)}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.checkboxBox,
                freshnessConfirmed && { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
              ]}
            >
              {freshnessConfirmed && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
            </View>
            <Text style={styles.declarationText}>
              I declare that this food has been prepared hygienically, stored appropriately, and is completely safe for human consumption.
            </Text>
          </TouchableOpacity>
        </View>

        {/* SECTION D: Pickup Information */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#DBEAFE' }]}>
              <MapPin size={18} color="#2563EB" />
            </View>
            <Text style={styles.sectionHeading}>Pickup Information</Text>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>
                Pickup Address <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TouchableOpacity
                style={styles.gpsBtn}
                onPress={handleGetLocation}
                disabled={locating}
              >
                {locating ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <>
                    <Navigation size={12} color={COLORS.primary} style={{ marginRight: 4 }} />
                    <Text style={styles.gpsText}>Detect GPS</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.textInput}
              placeholder="Enter kitchen or outlet pickup address"
              placeholderTextColor="#94A3B8"
              value={pickupAddress}
              onChangeText={setPickupAddress}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Consume / Collect Before</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {EXPIRY_HOURS_OPTIONS.map((opt) => {
                const isSelected = expiryHours === opt.hours;
                return (
                  <TouchableOpacity
                    key={opt.hours}
                    style={[styles.pill, isSelected && styles.pillActive]}
                    onPress={() => setExpiryHours(opt.hours)}
                  >
                    <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.rowTwoCol}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Contact Person</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Name"
                placeholderTextColor="#94A3B8"
                value={contactPerson}
                onChangeText={setContactPerson}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Contact Number</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Phone"
                placeholderTextColor="#94A3B8"
                value={contactNumber}
                onChangeText={setContactNumber}
                keyboardType="phone-pad"
              />
            </View>
          </View>
        </View>

        {/* SECTION E: Additional Information */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconBox, { backgroundColor: '#F1F5F9' }]}>
              <Info size={18} color={COLORS.textPrimary} />
            </View>
            <Text style={styles.sectionHeading}>Additional Information</Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Special Pickup Instructions</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Come via back kitchen entrance, ask for Manager Ramesh"
              placeholderTextColor="#94A3B8"
              value={pickupInstructions}
              onChangeText={setPickupInstructions}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Distribution Restrictions (Optional)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Please distribute immediately while hot"
              placeholderTextColor="#94A3B8"
              value={distributionRestrictions}
              onChangeText={setDistributionRestrictions}
            />
          </View>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitBtn, loading && { opacity: 0.8 }]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.9}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <CheckCircle2 size={20} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 8 }} />
              <Text style={styles.submitBtnText}>Publish Food Donation</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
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
  backBtn: {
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
  helpBtn: {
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
  photoContainer: {
    height: 180,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: SPACING.md,
    ...SHADOWS.md,
  },
  heroPhoto: {
    width: '100%',
    height: '100%',
  },
  changePhotoBtn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  changePhotoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
  },
  errorText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 13,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    ...SHADOWS.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm + 4,
  },
  sectionIconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  fieldGroup: {
    marginBottom: SPACING.sm + 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  requiredStar: {
    color: COLORS.danger,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  textArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  foodTypeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  foodTypeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  foodTypeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowTwoCol: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  unitChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: '#F1F5F9',
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unitChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  unitChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  unitChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  allergenRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  allergenChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  allergenChipActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  allergenChipText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  allergenChipTextActive: {
    color: '#B45309',
    fontWeight: '700',
  },
  declarationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#DCFCE7',
    padding: SPACING.sm + 4,
    borderRadius: RADIUS.md,
    marginTop: 6,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  declarationText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.primaryDark,
    lineHeight: 17,
    fontWeight: '500',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  gpsText: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '700',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.full,
    paddingVertical: 15,
    marginTop: SPACING.sm,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
