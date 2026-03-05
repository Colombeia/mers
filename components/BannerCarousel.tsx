import React, { useState, useRef } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  useWindowDimensions,
  TouchableOpacity,
  Linking,
  Modal,
  StyleSheet,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useBanners } from "../lib/hooks/useBanners";

export const BannerCarousel = () => {
  const { banners, loading } = useBanners();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const scrollViewRef = useRef<ScrollView>(null);

  // Determinar si es tablet (768px o más)
  const isTablet = width >= 768;
  const bannerWidth = isTablet ? width / 2 - 24 : width - 32; // Ajuste para padding

  if (loading || banners.length === 0) return null;

  const normalizeUrl = (rawUrl: string): string | null => {
    const trimmed = rawUrl?.trim().replace(/^['\"]|['\"]$/g, "");
    if (!trimmed) return null;

    const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed);
    const withScheme = hasScheme ? trimmed : `https://${trimmed}`;

    try {
      return encodeURI(withScheme);
    } catch {
      return withScheme;
    }
  };

  const closeConfirmModal = () => {
    setConfirmVisible(false);
    setPendingUrl(null);
  };

  const handleBannerPress = (url: string) => {
    const normalizedUrl = normalizeUrl(url);
    if (!normalizedUrl) return;

    setPendingUrl(normalizedUrl);
    setConfirmVisible(true);
  };

  const confirmRedirect = async () => {
    if (!pendingUrl) return;

    try {
      const canOpen = await Linking.canOpenURL(pendingUrl);

      if (!canOpen) {
        console.error("URL no soportada:", pendingUrl);
        closeConfirmModal();
        return;
      }

      await Linking.openURL(pendingUrl);
    } catch (err) {
      console.error("Error al abrir URL:", err);
    } finally {
      closeConfirmModal();
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const calculatedIndex = Math.round(contentOffsetX / bannerWidth);
    setCurrentIndex(calculatedIndex);
  };

  return (
    <View style={styles.container}>
      {/* ScrollView horizontal con paginación */}
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled={!isTablet}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        contentContainerStyle={styles.scrollContent}
        snapToInterval={isTablet ? bannerWidth + 16 : undefined}
        decelerationRate={isTablet ? "fast" : "normal"}
      >
        {banners.map((banner) => (
          <TouchableOpacity
            key={banner.id}
            onPress={() => handleBannerPress(banner.url)}
            style={[
              styles.bannerWrapper,
              {
                width: bannerWidth,
                marginRight: isTablet ? 16 : 0,
              },
            ]}
            activeOpacity={0.9}
          >
            <Image
              source={{ uri: banner.imageUrl }}
              style={[
                styles.bannerImage,
                {
                  height: bannerWidth / 2, // Ratio 2:1
                },
              ]}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Indicadores de página - solo si hay más de 1 banner */}
      {banners.length > 1 && (
        <View style={styles.indicatorsContainer}>
          {banners.map((_, index) => (
            <View
              key={index}
              style={[
                styles.indicator,
                {
                  backgroundColor:
                    index === currentIndex ? "#ea580c" : "#d1d5db",
                  width: index === currentIndex ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>
      )}

      <Modal
        visible={confirmVisible}
        transparent
        animationType="fade"
        onRequestClose={closeConfirmModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={closeConfirmModal}
              activeOpacity={0.7}
            >
              <Feather name="x" size={20} color="#64748b" />
            </TouchableOpacity>

            <Text style={styles.modalTitle}>Confirmar redirección</Text>
            <Text style={styles.modalMessage}>
              Ud saldrá de la aplicación y será redirigido a:
            </Text>
            <Text style={styles.modalUrl}>{pendingUrl}</Text>

            <TouchableOpacity
              style={styles.acceptButton}
              onPress={confirmRedirect}
              activeOpacity={0.85}
            >
              <Text style={styles.acceptButtonText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  scrollContent: {
    paddingLeft: 0,
    paddingRight: 16,
  },
  bannerWrapper: {
    overflow: "hidden",
  },
  bannerImage: {
    width: "100%",
    borderRadius: 12,
  },
  indicatorsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  indicator: {
    height: 8,
    borderRadius: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  closeButton: {
    alignSelf: "flex-end",
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f1f5f9",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 4,
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 14,
    color: "#334155",
    lineHeight: 20,
  },
  modalUrl: {
    marginTop: 10,
    marginBottom: 16,
    fontSize: 13,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  acceptButton: {
    backgroundColor: "#ea580c",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  acceptButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});
