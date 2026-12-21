import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  FlatList, Image, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/index';
import { useShotlist } from '@features/shotlist/hooks/useShotlist';
import { Colors, TextStyle, Spacing, Radius, Shadow, FontFamily } from '@shared/ui';
import { toFileUri } from '@shared/utils/fileUri';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function SessionReviewScreen() {
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const approvalStatus = useCaptureSessionStore((s) => s.approvalStatus);
  const setApprovalStatus = useCaptureSessionStore((s) => s.setApprovalStatus);
  const { shotlist } = useShotlist();

  const slugs = Object.keys(capturedPhotos);
  const [currentIndex, setCurrentIndex] = useState(0);

  const currentSlug = slugs[currentIndex] ?? null;
  const currentPhoto = currentSlug ? capturedPhotos[currentSlug] : null;
  const shotName = currentSlug
    ? (shotlist?.items.find((i) => i.slug === currentSlug)?.name ?? currentSlug)
    : '—';

  const approvedCount = slugs.filter((s) => approvalStatus[s] === 'approved').length;
  const totalPhotos = slugs.length;
  const approvedPct = totalPhotos === 0 ? 0 : approvedCount / totalPhotos;
  // Count that actually matches session-upload filter: not retake, not discarded
  const uploadableCount = slugs.filter(
    (s) => !approvalStatus[s] || approvalStatus[s] === 'approved',
  ).length;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Back */}
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>‹ Sesión</Text>
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* Full-width photo */}
        <View style={styles.photoWrap}>
          {currentPhoto ? (
            <Image
              source={{ uri: toFileUri(currentPhoto.uri) }}
              style={styles.photo}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder]}>
              <Text style={styles.photoPlaceholderText}>Sin foto</Text>
            </View>
          )}

          {/* Dots overlay */}
          <View style={styles.dots}>
            {slugs.map((_, i) => (
              <View
                key={i}
                style={[styles.dot, i === currentIndex && styles.dotActive]}
              />
            ))}
          </View>

          {/* Shot name bottom-left */}
          <View style={styles.photoLabel}>
            <Text style={styles.photoLabelText}>{shotName}</Text>
          </View>

          {/* Counter bottom-right */}
          <View style={styles.photoCounter}>
            <Text style={styles.photoCounterText}>{currentIndex + 1} / {totalPhotos}</Text>
          </View>
        </View>

        {/* Prev/Next navigation */}
        <View style={styles.navRow}>
          <TouchableOpacity
            style={[styles.navBtn, currentIndex === 0 && styles.navBtnDisabled]}
            onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
          >
            <Text style={styles.navBtnText}>‹ Anterior</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navBtn, currentIndex === slugs.length - 1 && styles.navBtnDisabled]}
            onPress={() => setCurrentIndex((i) => Math.min(slugs.length - 1, i + 1))}
            disabled={currentIndex === slugs.length - 1}
          >
            <Text style={styles.navBtnText}>Siguiente ›</Text>
          </TouchableOpacity>
        </View>

        {/* Action buttons */}
        {currentSlug && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.actionApprove,
                approvalStatus[currentSlug] === 'approved' && styles.actionActive,
              ]}
              onPress={() => setApprovalStatus(currentSlug, 'approved')}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>✓ Aprobar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.actionRetake,
                approvalStatus[currentSlug] === 'retake' && styles.actionActiveBlue,
              ]}
              onPress={() => setApprovalStatus(currentSlug, 'retake')}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>↺ Repetir</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.actionDiscard,
                approvalStatus[currentSlug] === 'discarded' && styles.actionActiveRed,
              ]}
              onPress={() => setApprovalStatus(currentSlug, 'discarded')}
              activeOpacity={0.8}
            >
              <Text style={styles.actionBtnText}>✕ Descartar</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Thumbnail strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbnailStrip}
        >
          {slugs.map((slug, i) => {
            const photo = capturedPhotos[slug];
            const isActive = i === currentIndex;
            const isApproved = approvalStatus[slug] === 'approved';
            return (
              <TouchableOpacity key={slug} onPress={() => setCurrentIndex(i)} activeOpacity={0.7}>
                <View style={[styles.thumb, isActive && styles.thumbActive]}>
                  {photo && (
                    <Image source={{ uri: photo.uri }} style={styles.thumbImg} resizeMode="cover" />
                  )}
                  {isApproved && (
                    <View style={styles.thumbCheck}>
                      <Text style={styles.thumbCheckText}>✓</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Progress bar */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Aprobadas {approvedCount} / {totalPhotos}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${approvedPct * 100}%` }]} />
          </View>
        </View>

        {/* CTAs */}
        <View style={styles.ctas}>
          <TouchableOpacity
            style={styles.uploadBtn}
            onPress={() => router.replace('/(app)/session-upload' as never)}
            activeOpacity={0.8}
          >
            <Text style={styles.uploadBtnText}>Subir fotos ({uploadableCount})</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.keepBtn} activeOpacity={0.7}>
            <Text style={styles.keepBtnText}>Seguir revisando</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  backBtn: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.base },
  backText: { ...TextStyle.body, color: Colors.accent },
  scroll: { paddingBottom: Spacing['5xl'] },

  photoWrap: {
    height: 280,
    backgroundColor: Colors.textPrimary,
    position: 'relative',
  },
  photo: { width: '100%', height: '100%' },
  photoPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  photoPlaceholderText: { color: Colors.textMuted, fontSize: 16 },
  dots: {
    position: 'absolute',
    top: 12,
    left: 0, right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActive: { width: 20, borderRadius: 3, backgroundColor: Colors.white },
  photoLabel: {
    position: 'absolute',
    bottom: 12, left: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radius.full,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  photoLabelText: { fontFamily: FontFamily.mono, fontSize: 11, color: Colors.white },
  photoCounter: {
    position: 'absolute',
    bottom: 12, right: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radius.full,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  photoCounterText: { fontFamily: FontFamily.mono, fontSize: 11, color: Colors.white },

  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  navBtn: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.base },
  navBtnDisabled: { opacity: 0.3 },
  navBtnText: { ...TextStyle.body, color: Colors.accent },

  actions: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
    marginBottom: Spacing.base,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  actionApprove: { borderColor: Colors.successBorder },
  actionRetake: { borderColor: Colors.border },
  actionDiscard: { borderColor: Colors.dangerBorder },
  actionActive: { backgroundColor: Colors.successLight, borderColor: Colors.success },
  actionActiveBlue: { backgroundColor: Colors.accentLight, borderColor: Colors.accent },
  actionActiveRed: { backgroundColor: Colors.dangerLight, borderColor: Colors.danger },
  actionBtnText: { fontFamily: FontFamily.sansBold, fontSize: 13, color: Colors.textPrimary },

  thumbnailStrip: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.base,
    gap: Spacing.sm,
  },
  thumb: {
    width: 56, height: 44,
    borderRadius: Radius.xs,
    backgroundColor: Colors.border,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  thumbActive: { borderWidth: 2, borderColor: Colors.accent },
  thumbImg: { width: '100%', height: '100%' },
  thumbCheck: {
    position: 'absolute',
    bottom: 2, right: 2,
    backgroundColor: Colors.success,
    borderRadius: 6,
    width: 14, height: 14,
    justifyContent: 'center', alignItems: 'center',
  },
  thumbCheckText: { color: Colors.white, fontSize: 9, fontWeight: '700' },

  progressSection: { paddingHorizontal: Spacing.xl, marginBottom: Spacing.base },
  progressHeader: { marginBottom: Spacing.xs },
  progressLabel: { ...TextStyle.bodySmall, color: Colors.textSecondary },
  progressTrack: {
    height: 6, backgroundColor: Colors.border, borderRadius: 3,
  },
  progressFill: { height: '100%', backgroundColor: Colors.success, borderRadius: 3 },

  ctas: { paddingHorizontal: Spacing.xl, gap: Spacing.sm },
  uploadBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  uploadBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
  keepBtn: { paddingVertical: Spacing.sm, alignItems: 'center' },
  keepBtnText: { ...TextStyle.body, color: Colors.textSecondary },
});
