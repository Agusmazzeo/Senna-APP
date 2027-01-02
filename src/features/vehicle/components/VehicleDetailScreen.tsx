import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  FlatList, Modal, useWindowDimensions, Alert, ActionSheetIOS, Platform, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useVehicleStore, useCaptureSessionStore } from '@store/index';
import {
  Colors, TextStyle, Spacing, Radius, Shadow, FontFamily,
} from '@shared/ui';
import { ProgressRing } from '@shared/ui';
import { TrashIcon } from '@shared/ui/TrashIcon';
import { getVehicle, uploadHeroImage, setImagePrimary } from '../services/vehicleApiService';
import type { ApiVehicle } from '../types';
import { LicensePlate } from './LicensePlate';
import { useVehicleImages } from '../hooks/useVehicleImages';
import { useVideoPlayer, VideoView, type StatusChangeEventPayload } from 'expo-video';
import { useEventListener } from 'expo';
import { useVehicleVideo } from '../hooks/useVehicleVideo';
import { SpinViewer } from './SpinViewer';
import { VideoProcessingPanel, type ProcessingAction } from './VideoProcessingPanel';
import { SpinViewerFullscreen } from './SpinViewerFullscreen';
import { useVehicle360Frames } from '../hooks/useVehicle360Frames';
import {
  submitVideo, resetVideo, deleteVideo, canRetryProcessing, videoActionErrorMessage,
} from '../services/vehicleVideoService';
import { useRecordingStore } from '@store/recordingStore';
import { useVehicleVideoStore } from '@store/vehicleVideoStore';
import { uploadVehicleVideo, uploadErrorMessage } from '@features/recording/services/vehicleVideoUploadService';

const TOTAL_SHOTS = 18;

// ── Status pill ──────────────────────────────────────────────────────────────

type PillVariant = 'pending' | 'inProgress' | 'completed';

function getStatusVariant(
  apiStatus: string | undefined,
  capturedCount: number,
): PillVariant {
  if (!apiStatus) {
    if (capturedCount >= TOTAL_SHOTS) return 'completed';
    if (capturedCount > 0) return 'inProgress';
    return 'pending';
  }
  if (apiStatus === 'completed' || apiStatus === 'published') return 'completed';
  if (apiStatus === 'in_progress' || apiStatus === 'processing') return 'inProgress';
  return 'pending';
}

const PILL_CONFIG: Record<PillVariant, { label: string; color: string; bg: string; border: string }> = {
  pending:    { label: 'Pendiente',    color: Colors.textSecondary, bg: 'rgba(112,112,112,0.12)', border: 'rgba(112,112,112,0.25)' },
  inProgress: { label: 'En progreso',  color: Colors.warning,       bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.30)' },
  completed:  { label: 'Completado',   color: Colors.success,       bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.30)' },
};

function StatusPillBadge({ variant }: { variant: PillVariant }) {
  const cfg = PILL_CONFIG[variant];
  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <View style={[styles.pillDot, { backgroundColor: cfg.color }]} />
      <Text style={[styles.pillText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

// ── Spec row ─────────────────────────────────────────────────────────────────

function SpecRow({ label, value, mono = false, odd }: {
  label: string; value: string; mono?: boolean; odd: boolean;
}) {
  return (
    <View style={[styles.specRow, odd && styles.specRowOdd]}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={[styles.specValue, mono && styles.specValueMono]} numberOfLines={1}>
        {value || '—'}
      </Text>
    </View>
  );
}

// ── Video section ─────────────────────────────────────────────────────────────

function VideoSection({ cdnUrl }: { cdnUrl: string }) {
  const [playerError, setPlayerError] = useState<string | null>(null);

  const player = useVideoPlayer(cdnUrl, (p) => {
    p.loop = false;
    p.play();
  });

  useEventListener(player, 'statusChange', ({ status, error }: StatusChangeEventPayload) => {
    if (status === 'error') {
      setPlayerError(error?.message ?? 'Error al cargar el video');
    } else {
      setPlayerError(null);
    }
  });

  if (playerError) {
    return (
      <View style={[styles.videoPlayerWrap, styles.videoErrorWrap]}>
        <Text style={styles.videoErrorText}>⚠ {playerError}</Text>
      </View>
    );
  }

  return (
    <View style={styles.videoPlayerWrap}>
      <VideoView
        player={player}
        style={styles.videoPlayer}
        allowsPictureInPicture
        nativeControls
      />
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useVehicleStore((s) => s.savedVehicles.find((v) => v.id === id));
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const approvalStatus = useCaptureSessionStore((s) => s.approvalStatus);
  const setVehicleID = useCaptureSessionStore((s) => s.setVehicleID);
  const pendingHeroPhoto = useCaptureSessionStore((s) => s.pendingHeroPhoto);
  const setPendingHeroPhoto = useCaptureSessionStore((s) => s.setPendingHeroPhoto);
  const [apiVehicle, setApiVehicle] = useState<ApiVehicle | null>(null);
  const [heroUploading, setHeroUploading] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxKey, setLightboxKey] = useState(0);
  const [featuresExpanded, setFeaturesExpanded] = useState(false);
  const lightboxRef = useRef<FlatList<{ key: string; uri: string | null; isPrimary: boolean }> | null>(null);
  const { width: screenWidth } = useWindowDimensions();

  const lightboxViewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;
  const lightboxOnViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      const idx = viewableItems[0]?.index;
      if (idx != null) setLightboxIndex(idx);
    },
  ).current;
  const { images: vehicleImages, refetch: refetchImages } = useVehicleImages(id ?? null);
  const { video: vehicleVideo, loading: videoLoading, refetch: refetchVideo, markProcessing } = useVehicleVideo(id ?? null);
  const spinFrames = useVehicle360Frames(id ?? null, vehicleVideo?.status === 'processed');
  const [spinFullscreen, setSpinFullscreen] = useState(false);
  const [processingAction, setProcessingAction] = useState<ProcessingAction | null>(null);
  // Read by the stop confirmation, which can outlive the processing state
  const videoStatusRef = useRef(vehicleVideo?.status);
  videoStatusRef.current = vehicleVideo?.status;
  // Blocks a second tap that lands before the processing panel replaces the button
  const submittingRef = useRef(false);
  // Shown from the tap on, without waiting for the server
  const showProcessing =
    vehicleVideo?.status === 'processing' || processingAction === 'submit' || processingAction === 'retry';

  const savedRecordings = useRecordingStore((s) => s.savedRecordings);
  const deleteLocalRecording = useRecordingStore((s) => s.deleteRecording);
  const latestRecordingForVehicle = savedRecordings.find((r) => r.vehicleId === id);

  const videoUploadStatus = useVehicleVideoStore((s) => s.uploadStatus);
  const setVideoUploadStatus = useVehicleVideoStore((s) => s.setUploadStatus);
  const setVideoUploadError = useVehicleVideoStore((s) => s.setUploadError);
  const videoUploadError = useVehicleVideoStore((s) => s.uploadError);
  const videoUploadProgress = useVehicleVideoStore((s) => s.uploadProgress);
  const setVideoUploadProgress = useVehicleVideoStore((s) => s.setUploadProgress);
  const resetVideoUpload = useVehicleVideoStore((s) => s.reset);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    getVehicle(id)
      .then((v) => { if (!cancelled) setApiVehicle(v); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [id]);

  const uploadHero = useCallback(async (uri: string, contentType: string) => {
    if (!id) return;
    setHeroUploading(true);
    try {
      const img = await uploadHeroImage(id, uri, contentType);
      await setImagePrimary(id, img.id);
      refetchImages();
    } catch (e: unknown) {
      Alert.alert('Error', 'No se pudo subir la imagen. Intenta de nuevo.');
      console.error('Hero upload failed:', e);
    } finally {
      setHeroUploading(false);
    }
  }, [id, refetchImages]);

  // Upload the photo accepted on the capture screen
  useEffect(() => {
    if (pendingHeroPhoto == null || pendingHeroPhoto.vehicleID !== id) return;
    setPendingHeroPhoto(null);
    void uploadHero(pendingHeroPhoto.uri, 'image/jpeg');
  }, [pendingHeroPhoto, id, setPendingHeroPhoto, uploadHero]);

  // ── Not-found guard ────────────────────────────────────────────────────────
  if (!vehicle) {
    return (
      <SafeAreaView style={styles.safe}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/(app)/menu')}>
          <Text style={styles.backText}>‹ Vehículos</Text>
        </TouchableOpacity>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Vehículo no encontrado.</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Derived values ─────────────────────────────────────────────────────────
  const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Vehículo';
  // The owner's vehicle endpoint omits hero_image, so read the primary image from the list
  const heroImageUrl =
    vehicleImages.find((img) => img.is_primary === true)?.cdn_url ??
    apiVehicle?.hero_image?.cdn_url ??
    null;
  const features = vehicle.catalogConfig?.features ?? apiVehicle?.catalog_config?.features ?? [];

  const capturedSlugs = Object.keys(capturedPhotos);
  const capturedCount = capturedSlugs.length;
  const discardedCount = capturedSlugs.filter((s) => approvalStatus[s] === 'discarded').length;
  const pendingCount = Math.max(0, TOTAL_SHOTS - capturedCount);

  // When no active local session, reflect server images in progress stats
  const displayCount = capturedCount > 0 ? capturedCount : vehicleImages.length;
  const displayPending = Math.max(0, TOTAL_SHOTS - displayCount);

  const statusVariant = getStatusVariant(apiVehicle?.status, displayCount);

  const pc = apiVehicle?.catalog_config;
  const powertrain = pc?.powertrain;
  const body = pc?.body;

  const motorStr = [
    powertrain?.engineFuelType,
    powertrain?.engineHp != null ? `${powertrain.engineHp} hp` : null,
  ].filter(Boolean).join(' · ') || '—';

  const specGroups: { title: string; specs: { label: string; value: string; mono?: boolean }[] }[] = [
    {
      title: 'Identidad',
      specs: [
        { label: 'Año',      value: vehicle.year != null ? String(vehicle.year) : '—', mono: true },
        { label: 'Marca',    value: vehicle.make ?? '—' },
        { label: 'Modelo',   value: vehicle.model ?? '—' },
        { label: 'Versión',  value: vehicle.trim ?? pc?.trim ?? '—' },
      ],
    },
    {
      title: 'Colores',
      specs: [
        { label: 'Color exterior', value: vehicle.color ?? apiVehicle?.exterior_color ?? '—' },
        { label: 'Color interior', value: apiVehicle?.interior_color ?? '—' },
      ],
    },
    {
      title: 'Mecánica',
      specs: [
        { label: 'Motor',          value: motorStr },
        { label: 'Transmisión',    value: powertrain?.transmissionType ?? '—' },
        { label: 'Tracción',       value: powertrain?.drivetrain ?? '—' },
        { label: 'Combustible',    value: powertrain?.engineFuelType ?? '—' },
        { label: 'Kilometraje',    value: vehicle.odometer != null ? `${vehicle.odometer.toLocaleString('es')} km` : '—', mono: true },
        { label: 'No. de puertas', value: body?.doorCount != null ? String(body.doorCount) : '—', mono: true },
      ],
    },
  ];

  // ── Actions ────────────────────────────────────────────────────────────────

  function takeHeroPhoto() {
    if (!id) return;
    router.push({ pathname: '/(app)/photo-capture', params: { heroVehicleId: id } });
  }

  async function pickAndUploadHeroImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Se necesita acceso a la galería.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.9 });
    const asset = result.canceled ? undefined : result.assets[0];
    if (asset == null) return;
    await uploadHero(asset.uri, asset.mimeType ?? 'image/jpeg');
  }

  function handleHeroImagePress() {
    if (heroUploading) return;
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancelar', 'Tomar foto', 'Elegir de galería'],
          cancelButtonIndex: 0,
        },
        (idx) => {
          if (idx === 1) takeHeroPhoto();
          else if (idx === 2) pickAndUploadHeroImage();
        },
      );
    } else {
      Alert.alert('Foto principal', 'Selecciona una opción', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Tomar foto', onPress: () => takeHeroPhoto() },
        { text: 'Elegir de galería', onPress: () => pickAndUploadHeroImage() },
      ]);
    }
  }

  function handleStartCapture() {
    setVehicleID(vehicle!.id);
    router.push('/(app)/photo-shotlist');
  }

  function handleReviewPhotos() {
    router.push('/(app)/session-review');
  }


  function handleCapture360Video() {
    router.push({
      pathname: '/(app)/record',
      params: { vehicleId: id },
    });
  }

  function handleDiscardAndReRecord() {
    if (latestRecordingForVehicle) {
      deleteLocalRecording(latestRecordingForVehicle.id);
    }
    resetVideoUpload();
    handleCapture360Video();
  }

  // Reload even on failure: the video may have changed or finished meanwhile
  async function runVideoAction(
    action: () => Promise<void>,
    failureMessage: string,
    reload?: { silent: boolean },
  ) {
    try {
      await action();
    } catch (e: unknown) {
      console.error('Video action failed:', e);
      Alert.alert('Error', videoActionErrorMessage(e, failureMessage));
    }
    await refetchVideo(reload);
  }

  async function handleSubmitVideo() {
    if (!id || submittingRef.current) return;
    submittingRef.current = true;
    setProcessingAction('submit');
    await runVideoAction(async () => {
      await submitVideo(id);
      markProcessing();
    }, 'No se pudo enviar el video. Intenta de nuevo.', { silent: true });
    setProcessingAction(null);
    submittingRef.current = false;
  }

  function handleDeleteVideo() {
    if (!id) return;
    const hasSpin = vehicleVideo?.status === 'processed';
    Alert.alert(
      hasSpin ? '¿Eliminar la vista 360?' : '¿Eliminar el video?',
      hasSpin
        ? 'Se eliminarán el video y su vista 360 para que puedas subir uno nuevo. Esta acción no se puede deshacer.'
        : 'Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteVideo(id);
              refetchVideo();
              if (latestRecordingForVehicle) {
                deleteLocalRecording(latestRecordingForVehicle.id);
              }
              resetVideoUpload();
            } catch (e: unknown) {
              console.error('Delete video failed:', e);
              Alert.alert('Error', videoActionErrorMessage(e, 'No se pudo eliminar el video. Intenta de nuevo.'));
              refetchVideo();
            }
          },
        },
      ],
    );
  }

  function handleStopProcessing() {
    if (!id) return;
    Alert.alert(
      '¿Detener el procesamiento?',
      'Tu video se conserva y puedes enviarlo de nuevo.',
      [
        { text: 'Seguir esperando', style: 'cancel' },
        {
          text: 'Detener',
          style: 'destructive',
          onPress: async () => {
            // Resetting a finished video would throw away its 360 view
            if (videoStatusRef.current !== 'processing') return;
            setProcessingAction('stop');
            await runVideoAction(() => resetVideo(id), 'No se pudo detener el procesamiento. Intenta de nuevo.');
            setProcessingAction(null);
          },
        },
      ],
    );
  }

  async function handleRetryProcessing() {
    if (!id) return;
    setProcessingAction('retry');
    await runVideoAction(async () => {
      await resetVideo(id);
      await submitVideo(id);
    }, 'No se pudo reintentar. Intenta de nuevo.');
    setProcessingAction(null);
  }

  async function handleUploadVideo() {
    if (!id || !latestRecordingForVehicle) return;
    setVideoUploadProgress(0);
    setVideoUploadError(null);
    setVideoUploadStatus('uploading');
    try {
      await uploadVehicleVideo(
        id,
        latestRecordingForVehicle.videoPath,
        latestRecordingForVehicle.sensorLog ?? null,
        latestRecordingForVehicle.durationSeconds,
        setVideoUploadProgress,
      );
      setVideoUploadStatus('success');
      refetchVideo();
    } catch (e: unknown) {
      console.error('Upload video failed:', e);
      setVideoUploadStatus('error');
      setVideoUploadError(uploadErrorMessage(e));
    }
  }

  // ── Gallery data ───────────────────────────────────────────────────────────
  const galleryData: { key: string; uri: string | null; isPrimary: boolean }[] =
    capturedCount > 0
      ? capturedSlugs.map((slug) => ({
          key: slug,
          uri: capturedPhotos[slug]?.uri ?? null,
          isPrimary: false,
        }))
      : vehicleImages.map((img) => ({
          key: img.id,
          uri: img.cdn_url,
          isPrimary: img.is_primary === true,
        }));

  const hasPhotos = galleryData.length > 0;
  // Ghost count — only relevant during active local session
  const galleryPendingCount = capturedCount > 0 ? displayPending : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* ── 1. Hero ──────────────────────────────────────────────────────── */}
        <View style={styles.hero}>
          {/* Nav row */}
          <View style={styles.heroNav}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.replace('/(app)/menu')}>
              <Text style={styles.backText}>‹ Vehículos</Text>
            </TouchableOpacity>
            <Text style={styles.heroNavLabel}>Detalle</Text>
            <StatusPillBadge variant={statusVariant} />
          </View>

          {/* Vehicle name */}
          <Text style={styles.heroTitle}>{title}</Text>
          {vehicle.trim ? (
            <Text style={styles.heroSub}>{vehicle.trim}{vehicle.color ? ` · ${vehicle.color}` : ''}</Text>
          ) : null}
          {vehicle.licensePlate ? (
            <View style={styles.heroPlateWrap}>
              <LicensePlate plate={vehicle.licensePlate} mini />
            </View>
          ) : vehicle.chassisNumber ? (
            <Text style={styles.heroVin}>{vehicle.chassisNumber}</Text>
          ) : null}

          {/* Hero image */}
          <TouchableOpacity
            style={styles.heroImageSlot}
            onPress={handleHeroImagePress}
            activeOpacity={0.85}
          >
            {heroImageUrl ? (
              <>
                <Image
                  source={{ uri: heroImageUrl }}
                  style={styles.heroImage}
                  contentFit="cover"
                />
                <View style={styles.heroImageEditBadge}>
                  <Text style={styles.heroImageEditText}>
                    {heroUploading ? 'Subiendo…' : 'Cambiar foto'}
                  </Text>
                </View>
              </>
            ) : (
              <View style={styles.heroImagePlaceholder}>
                <View style={styles.heroImageIcon}>
                  <Text style={styles.heroImageIconText}>⬜</Text>
                </View>
                <Text style={styles.heroImageLabel}>
                  {heroUploading ? 'Subiendo…' : 'Foto principal'}
                </Text>
                <Text style={styles.heroImageSub}>Toca para agregar una imagen</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Compact progress indicator */}
          {displayCount > 0 && (
            <View style={styles.heroProgress}>
              <Text style={styles.heroProgressText}>{displayCount}/{TOTAL_SHOTS} fotos</Text>
              <View style={styles.heroProgressTrack}>
                <View
                  style={[
                    styles.heroProgressFill,
                    { width: `${Math.round((displayCount / TOTAL_SHOTS) * 100)}%` },
                  ]}
                />
              </View>
            </View>
          )}
        </View>

        {/* ── 2. Sesión fotográfica (primary action — above fold) ────────── */}
        <View style={[styles.card, styles.sessionCard]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccentBar} />
            <Text style={styles.cardTitle}>Sesión fotográfica</Text>
          </View>
          <View style={styles.sessionBody}>
            {/* Ring + stats */}
            <View style={styles.sessionProgressRow}>
              <View style={styles.ringWrap}>
                <ProgressRing
                  total={TOTAL_SHOTS}
                  done={displayCount}
                  size={72}
                  color={Colors.accent}
                />
                <Text style={styles.ringFraction}>{displayCount}/{TOTAL_SHOTS}</Text>
                <Text style={styles.ringSub}>tomas</Text>
              </View>
              <View style={styles.sessionStats}>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>
                    {capturedCount > 0 ? 'Capturadas' : 'Subidas'}
                  </Text>
                  <Text style={[styles.statVal, { color: Colors.success }]}>{displayCount}</Text>
                </View>
                {capturedCount > 0 && (
                  <View style={styles.statRow}>
                    <Text style={styles.statLabel}>Descartadas</Text>
                    <Text style={[styles.statVal, { color: Colors.textMuted }]}>{discardedCount}</Text>
                  </View>
                )}
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Pendientes</Text>
                  <Text style={[styles.statVal, { color: Colors.warning }]}>{displayPending}</Text>
                </View>
                {/* Linear progress bar */}
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round((displayCount / TOTAL_SHOTS) * 100)}%` },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* CTA */}
            <TouchableOpacity style={styles.btnPrimary} onPress={handleStartCapture} activeOpacity={0.85}>
              <Text style={styles.btnPrimaryText}>{displayCount === 0 ? 'Iniciar sesión fotográfica' : 'Continuar sesión'}</Text>
            </TouchableOpacity>

            {capturedCount > 0 && (
              <TouchableOpacity onPress={handleReviewPhotos} activeOpacity={0.7}>
                <Text style={styles.btnLink}>Revisar fotos capturadas</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── 2b. Photo gallery strip (adjacent to session controls) ──────── */}
        {hasPhotos && (
          <View style={styles.galleryBg}>
            <View style={styles.galleryHeader}>
              <Text style={styles.galleryLabel}>Fotos</Text>
              <View style={styles.galleryPill}>
                <Text style={styles.galleryPillText}>
                  {capturedCount > 0
                    ? `${capturedCount} en sesión`
                    : `${vehicleImages.length} subidas`}
                </Text>
              </View>
            </View>
            <FlatList
              data={galleryData}
              horizontal
              keyExtractor={(item) => item.key}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryStrip}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  style={styles.galleryCard}
                  onPress={() => {
                    if (item.uri != null) {
                      setLightboxIndex(index);
                      setLightboxKey((k) => k + 1);
                    }
                  }}
                  activeOpacity={item.uri != null ? 0.85 : 1}
                >
                  {item.uri ? (
                    <Image
                      source={{ uri: item.uri }}
                      style={styles.galleryCardImage}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={[styles.galleryCardImage, styles.galleryCardPlaceholder]} />
                  )}
                  {item.isPrimary && (
                    <View style={styles.galleryPrimaryBadge}>
                      <Text style={styles.galleryPrimaryText}>Principal</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
              ListFooterComponent={
                galleryPendingCount > 0 ? (
                  <View style={styles.galleryGhost}>
                    <Text style={styles.galleryGhostNum}>+{galleryPendingCount}</Text>
                    <Text style={styles.galleryGhostLabel}>pendientes</Text>
                  </View>
                ) : undefined
              }
            />
          </View>
        )}

        {/* ── 3. Video 360 section ─────────────────────────────────────────── */}
        <View style={[styles.card, styles.cardSection]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccentBar} />
            <Text style={styles.cardTitle}>Video 360</Text>
            {!videoLoading && (vehicleVideo?.status === 'processed' || showProcessing) && (
              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={handleDeleteVideo}
                disabled={processingAction != null}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={vehicleVideo?.status === 'processed' ? 'Eliminar vista 360' : 'Eliminar video'}
                hitSlop={8}
              >
                <TrashIcon color="#EF4444" />
              </TouchableOpacity>
            )}
          </View>

          {videoLoading ? (
            <View style={styles.videoSection}>
              <View style={styles.videoLoadingPlaceholder}>
                <ActivityIndicator size="large" color={Colors.accent} />
                <Text style={styles.videoLoadingText}>Cargando video…</Text>
              </View>
            </View>
          ) : !vehicleVideo ? (
            latestRecordingForVehicle ? (
              <View style={styles.videoSection}>
                <Text style={styles.videoUploadLabel}>
                  Video grabado listo para subir
                </Text>
                {videoUploadStatus === 'uploading' ? (
                  <View style={styles.videoCaptureBtn}>
                    <Text style={styles.videoCaptureBtnText}>
                      Subiendo... {Math.round(videoUploadProgress * 100)}%
                    </Text>
                  </View>
                ) : videoUploadStatus === 'error' ? (
                  <>
                    <Text style={{ color: '#EF4444', marginBottom: 8, textAlign: 'center' }}>
                      {videoUploadError ?? 'Error al subir. Intenta de nuevo.'}
                    </Text>
                    <TouchableOpacity
                      style={styles.videoCaptureBtn}
                      onPress={handleUploadVideo}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.videoCaptureBtnText}>Reintentar</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={styles.videoCaptureBtn}
                    onPress={handleUploadVideo}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.videoCaptureBtnText}>Subir Video 360</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={handleDiscardAndReRecord}
                  activeOpacity={0.7}
                  style={{ marginTop: Spacing.xs }}
                >
                  <Text style={styles.btnLink}>Grabar de nuevo</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.videoCaptureBtn}
                onPress={handleCapture360Video}
                activeOpacity={0.75}
              >
                <Text style={styles.videoCaptureBtnText}>Capturar Video 360</Text>
              </TouchableOpacity>
            )
          ) : (
            // The 360 view and the processing panel bring their own margins, so they span the card
            <View style={vehicleVideo.status === 'processed' || showProcessing ? undefined : styles.videoSection}>
              {vehicleVideo.status === 'uploaded' && !showProcessing && (
                <>
                  <VideoSection cdnUrl={vehicleVideo.cdn_url} />
                  <View style={styles.videoActions}>
                    <TouchableOpacity
                      style={styles.videoSubmitBtn}
                      onPress={handleSubmitVideo}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.videoSubmitBtnText}>Enviar para procesamiento</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.videoDeleteBtn}
                      onPress={handleDeleteVideo}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.videoDeleteBtnText}>Eliminar</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
              {showProcessing && (
                <VideoProcessingPanel
                  // While submitting, updated_at is still the upload's
                  stuck={processingAction !== 'submit' && canRetryProcessing(vehicleVideo.updated_at)}
                  busy={processingAction}
                  onStop={handleStopProcessing}
                  onRetry={handleRetryProcessing}
                />
              )}
              {vehicleVideo.status === 'processed' && (
                spinFrames.length > 0 ? (
                  <View style={styles.spinWrap}>
                    <SpinViewer urls={spinFrames} onExpand={() => setSpinFullscreen(true)} />
                  </View>
                ) : (
                  // Until the frames arrive, so the card is never blank
                  <View style={styles.videoStatusRow}>
                    <View style={[styles.pill, { backgroundColor: 'rgba(16,185,129,0.15)', borderColor: 'rgba(16,185,129,0.30)' }]}>
                      <View style={[styles.pillDot, { backgroundColor: Colors.success }]} />
                      <Text style={[styles.pillText, { color: Colors.success }]}>Procesado</Text>
                    </View>
                  </View>
                )
              )}
              {vehicleVideo.status === 'failed' && (
                <View style={styles.videoStatusRow}>
                  <View style={[styles.pill, { backgroundColor: 'rgba(239,68,68,0.15)', borderColor: 'rgba(239,68,68,0.30)' }]}>
                    <View style={[styles.pillDot, { backgroundColor: '#EF4444' }]} />
                    <Text style={[styles.pillText, { color: '#EF4444' }]}>Error</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.videoDeleteBtn}
                    onPress={handleDeleteVideo}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.videoDeleteBtnText}>Eliminar y reintentar</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>

        {/* ── 4. Datos del vehículo ────────────────────────────────────────── */}
        <View style={[styles.card, styles.cardSection]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccentBar} />
            <Text style={styles.cardTitle}>Datos del vehículo</Text>
          </View>
          {specGroups.map((group) => (
            <View key={group.title}>
              <View style={styles.specGroupHeader}>
                <Text style={styles.specGroupTitle}>{group.title}</Text>
              </View>
              {group.specs.map((s, i) => (
                <SpecRow key={s.label} label={s.label} value={s.value} mono={s.mono} odd={i % 2 === 0} />
              ))}
            </View>
          ))}
        </View>

        {/* ── 5. Equipamiento ──────────────────────────────────────────────── */}
        {features.length > 0 && (
          <View style={[styles.card, styles.cardSection]}>
            <TouchableOpacity
              style={styles.equipRow}
              onPress={() => setFeaturesExpanded((v) => !v)}
              activeOpacity={0.75}
            >
              <View style={styles.cardAccentBar} />
              <Text style={styles.equipTitle}>Equipamiento</Text>
              <Text style={styles.equipCount}>{features.length} ítems</Text>
              <Text style={styles.equipChevron}>{featuresExpanded ? '▴' : '▾'}</Text>
            </TouchableOpacity>
            {featuresExpanded && (
              <View style={styles.equipList}>
                {features.map((feature, i) => (
                  <View key={feature} style={[styles.equipItem, i % 2 === 0 && styles.specRowOdd]}>
                    <View style={styles.equipDot} />
                    <Text style={styles.equipItemText}>{feature}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ── 5. Notas — TODO: hidden until edit functionality is implemented ── */}
        {false && (
        <View style={[styles.card, styles.cardSection]}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccentBar} />
            <Text style={styles.cardTitle}>Notas</Text>
          </View>
          <View style={styles.notasBody}>
            <View style={styles.notasField}>
              <Text style={styles.notasText}>Sin notas. Toca el ícono para agregar.</Text>
              <TouchableOpacity style={styles.editIcon} activeOpacity={0.7}>
                <Text style={{ color: Colors.accent, fontSize: 14 }}>✎</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
        )}

        <View style={styles.bottomSafe} />
      </ScrollView>

      {spinFullscreen && spinFrames.length > 0 && (
        <SpinViewerFullscreen urls={spinFrames} onClose={() => setSpinFullscreen(false)} />
      )}

      {/* ── Lightbox ──────────────────────────────────────────────────────── */}
      <Modal
        visible={lightboxIndex != null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLightboxIndex(null)}
      >
        <View style={styles.lightbox}>
          {/* Swipeable paging list */}
          <FlatList
            key={lightboxKey}
            ref={lightboxRef}
            data={galleryData}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={lightboxIndex ?? 0}
            getItemLayout={(_, index) => ({
              length: screenWidth,
              offset: screenWidth * index,
              index,
            })}
            keyExtractor={(item) => item.key}
            renderItem={({ item }) => (
              <View style={{ width: screenWidth, flex: 1, justifyContent: 'center' }}>
                {item.uri != null && (
                  <Image
                    source={{ uri: item.uri }}
                    style={{ width: screenWidth, height: '100%' }}
                    contentFit="contain"
                  />
                )}
              </View>
            )}
            onViewableItemsChanged={lightboxOnViewableItemsChanged}
            viewabilityConfig={lightboxViewabilityConfig}
          />

          {/* Close */}
          <TouchableOpacity style={styles.lightboxClose} onPress={() => setLightboxIndex(null)}>
            <Text style={styles.lightboxCloseText}>✕</Text>
          </TouchableOpacity>

          {/* Prev */}
          {lightboxIndex != null && lightboxIndex > 0 && (
            <TouchableOpacity
              style={[styles.lightboxNav, styles.lightboxNavLeft]}
              onPress={() => {
                const next = lightboxIndex - 1;
                setLightboxIndex(next);
                lightboxRef.current?.scrollToIndex({ index: next, animated: true });
              }}
            >
              <Text style={styles.lightboxNavText}>‹</Text>
            </TouchableOpacity>
          )}

          {/* Next */}
          {lightboxIndex != null && lightboxIndex < galleryData.length - 1 && (
            <TouchableOpacity
              style={[styles.lightboxNav, styles.lightboxNavRight]}
              onPress={() => {
                const next = lightboxIndex + 1;
                setLightboxIndex(next);
                lightboxRef.current?.scrollToIndex({ index: next, animated: true });
              }}
            >
              <Text style={styles.lightboxNavText}>›</Text>
            </TouchableOpacity>
          )}

          {/* Counter */}
          {lightboxIndex != null && (
            <View style={styles.lightboxCounter}>
              <Text style={styles.lightboxCounterText}>
                {lightboxIndex + 1} / {galleryData.length}
              </Text>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const HERO_BG = '#1A2332';

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: HERO_BG },

  scroll: { backgroundColor: Colors.canvas, paddingBottom: Spacing['5xl'] },

  // ── Hero ──
  hero: {
    backgroundColor: HERO_BG,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
  },
  heroNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  backBtn: { paddingVertical: Spacing.sm },
  backText: { ...TextStyle.body, color: 'rgba(255,255,255,0.7)' },
  heroNavLabel: {
    ...TextStyle.label,
    color: 'rgba(255,255,255,0.45)',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },

  // Status pill
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { ...TextStyle.caption, fontFamily: FontFamily.sansSemiBold, letterSpacing: 0.3 },

  // Vehicle name
  heroTitle: { ...TextStyle.heading2, color: Colors.white, letterSpacing: -0.3 },
  heroSub: { ...TextStyle.body, color: 'rgba(255,255,255,0.55)', marginTop: 2, marginBottom: Spacing.sm },
  heroVin: {
    ...TextStyle.monoSmall,
    color: 'rgba(255,255,255,0.4)',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: Radius.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignSelf: 'flex-start',
  },

  // Hero image slot
  heroImageSlot: {
    marginTop: Spacing.base,
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: '#243044',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderStyle: 'dashed',
  },
  heroImage: { width: '100%', height: '100%' },
  heroImageEditBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  heroImageEditText: {
    ...TextStyle.caption,
    color: 'rgba(255,255,255,0.90)',
    fontFamily: FontFamily.sansMedium,
  },
  heroImagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  heroImageIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImageIconText: { fontSize: 14, opacity: 0.4 },
  heroImageLabel: {
    ...TextStyle.label,
    color: 'rgba(255,255,255,0.3)',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  heroImageSub: { ...TextStyle.monoSmall, color: 'rgba(255,255,255,0.18)' },

  // ── Hero progress indicator ──
  heroProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  heroProgressText: {
    ...TextStyle.caption,
    color: 'rgba(255,255,255,0.6)',
    fontFamily: FontFamily.monoMedium,
  },
  heroProgressTrack: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  heroProgressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
    borderRadius: 2,
  },

  // ── Cards ──
  card: {
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadow.card,
  },
  cardSection: { marginTop: Spacing.sm },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,25,35,0.07)',
  },
  cardAccentBar: {
    width: 3,
    height: 18,
    backgroundColor: Colors.accent,
    borderRadius: 2,
  },
  cardTitle: {
    ...TextStyle.label,
    color: Colors.textPrimary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    flex: 1,
  },
  // ── Session card top border ──
  sessionCard: { borderTopWidth: 3, borderTopColor: Colors.accent },

  // ── Spec grid ──
  specRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,25,35,0.06)',
  },
  specRowOdd: { backgroundColor: '#F8F9FA' },
  specLabel: { ...TextStyle.body, color: Colors.textSecondary, flex: 1 },
  specValue: { ...TextStyle.body, color: Colors.textPrimary, fontFamily: FontFamily.sansMedium, textAlign: 'right', flexShrink: 1 },
  specValueMono: { fontFamily: FontFamily.mono, fontSize: 13 },

  // ── Spec groups ──
  specGroupHeader: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.accentLight,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(14,165,233,0.15)',
  },
  specGroupTitle: {
    ...TextStyle.caption,
    color: Colors.accent,
    fontFamily: FontFamily.sansSemiBold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },

  // ── Session progress ──
  sessionBody: { padding: Spacing.base },
  sessionProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    marginBottom: Spacing.base,
  },
  ringWrap: { alignItems: 'center', gap: 2 },
  ringFraction: { ...TextStyle.monoSmall, color: Colors.textPrimary, fontFamily: FontFamily.monoMedium },
  ringSub: { ...TextStyle.caption, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },

  sessionStats: { flex: 1, gap: Spacing.xs },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statLabel: { ...TextStyle.bodySmall, color: Colors.textSecondary },
  statVal: { fontFamily: FontFamily.monoMedium, fontSize: 13 },

  progressTrack: {
    marginTop: Spacing.xs,
    height: 4,
    backgroundColor: '#EEF2F5',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: Colors.accent, borderRadius: 2 },

  // CTA
  btnPrimary: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    marginBottom: Spacing.sm,
    ...Shadow.md,
  },
  btnPrimaryText: { ...TextStyle.cta, color: Colors.white },
  btnLink: {
    ...TextStyle.bodySmall,
    color: Colors.accent,
    fontFamily: FontFamily.sansMedium,
    textAlign: 'center',
    paddingVertical: Spacing.xs,
  },

  // ── Photo gallery strip ──
  galleryBg: {
    backgroundColor: Colors.surface,
    paddingBottom: Spacing.xl,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadow.card,
  },
  galleryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  galleryLabel: {
    ...TextStyle.label,
    color: Colors.textSecondary,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    flex: 1,
  },
  galleryPill: {
    backgroundColor: 'rgba(14,165,233,0.2)',
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: 'rgba(14,165,233,0.35)',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  galleryPillText: {
    ...TextStyle.caption,
    color: Colors.accent,
    fontFamily: FontFamily.sansSemiBold,
  },
  galleryStrip: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  galleryCard: {
    width: 220,
    height: 148,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.canvas,
  },
  galleryCardImage: { width: 220, height: 148 },
  galleryCardPlaceholder: { backgroundColor: Colors.canvas },
  galleryPrimaryBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: Colors.accent,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  galleryPrimaryText: {
    ...TextStyle.caption,
    color: Colors.white,
    fontFamily: FontFamily.sansBold,
  },
  galleryGhost: {
    width: 220,
    height: 148,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(15,25,35,0.03)',
    borderWidth: 1.5,
    borderColor: 'rgba(15,25,35,0.10)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  galleryGhostNum: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 20,
    color: Colors.textMuted,
  },
  galleryGhostLabel: {
    ...TextStyle.caption,
    color: Colors.textMuted,
  },

  videoLoadingPlaceholder: {
    height: 140,
    backgroundColor: 'rgba(15,25,35,0.06)',
    borderRadius: Radius.md,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  videoLoadingText: {
    fontFamily: FontFamily.mono,
    fontSize: 12,
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },

  // ── Notas ──
  notasBody: { padding: Spacing.base },
  notasField: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: 'rgba(15,25,35,0.07)',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    minHeight: 56,
  },
  notasText: { ...TextStyle.body, color: Colors.textMuted, fontStyle: 'italic', flex: 1, lineHeight: 22 },
  editIcon: {
    width: 28,
    height: 28,
    borderRadius: Radius.xs,
    backgroundColor: Colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Plate ──
  heroPlateWrap: { marginTop: Spacing.sm, alignSelf: 'flex-start' },

  // ── Equipamiento row ──
  equipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.base,
    gap: Spacing.sm,
  },
  equipTitle: {
    ...TextStyle.label,
    color: Colors.textPrimary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    flex: 1,
  },
  equipCount: { ...TextStyle.monoSmall, color: Colors.textMuted },
  equipChevron: { fontSize: 14, color: Colors.textMuted, lineHeight: 20 },

  // ── Equipamiento expanded list ──
  equipList: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,25,35,0.07)',
  },
  equipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,25,35,0.06)',
  },
  equipDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.accent,
    flexShrink: 0,
  },
  equipItemText: {
    ...TextStyle.body,
    color: Colors.textPrimary,
    flex: 1,
  },

  // ── Video 360 ──
  videoUploadLabel: {
    textAlign: 'center',
    fontFamily: FontFamily.sansMedium,
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  videoCaptureBtn: {
    backgroundColor: Colors.accent,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    alignItems: 'center',
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  videoCaptureBtnText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 15,
  },
  videoSection: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  videoPlayerWrap: {
    borderRadius: Radius.md,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
  },
  videoPlayer: {
    width: '100%' as const,
    height: 200,
  },
  videoErrorWrap: {
    height: 200,
    backgroundColor: 'rgba(244,63,94,0.06)',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.20)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  videoErrorText: {
    fontFamily: FontFamily.mono,
    fontSize: 12,
    color: Colors.danger,
    textAlign: 'center',
    paddingHorizontal: Spacing.base,
  },
  videoActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  videoSubmitBtn: {
    flex: 1,
    backgroundColor: Colors.accent,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  videoSubmitBtnText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 14,
  },
  videoDeleteBtn: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#EF4444',
    alignItems: 'center',
  },
  videoDeleteBtnText: {
    color: '#EF4444',
    fontFamily: FontFamily.sansMedium,
    fontSize: 14,
  },
  // Negative margin keeps the header the same height as the other cards'
  headerIconBtn: { padding: Spacing.xs, marginVertical: -Spacing.sm },
  spinWrap: { padding: Spacing.xs },
  videoStatusRow: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },

  // ── Misc ──
  notFound: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  notFoundText: { ...TextStyle.body, color: Colors.textMuted },
  bottomSafe: { height: Spacing['2xl'] },

  // ── Lightbox ──
  lightbox: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    top: 56,
    right: Spacing.xl,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxCloseText: {
    color: Colors.white,
    fontSize: 15,
    fontFamily: FontFamily.sansBold,
  },
  lightboxNav: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxNavLeft: { left: Spacing.xl },
  lightboxNavRight: { right: Spacing.xl },
  lightboxNavText: {
    color: Colors.white,
    fontSize: 26,
    fontFamily: FontFamily.sansExtraBold,
    lineHeight: 30,
  },
  lightboxCounter: {
    position: 'absolute',
    bottom: 48,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: 6,
  },
  lightboxCounterText: {
    fontFamily: FontFamily.mono,
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
});
