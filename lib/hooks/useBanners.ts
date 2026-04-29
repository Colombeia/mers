import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";
import { getPublicImageUrl } from "../supabase";

const DEFAULT_PUBLIC_BANNER_TYPES = ["HERO1", "HERO2"] as const;

export interface Banner {
  id: string;
  title: string;
  imageUrl: string;
  mobileImageUrl?: string;
  url: string;
  tipo: string;
}

type RawBanner = {
  id?: string | number;
  title?: string | null;
  titulo?: string | null;
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  mobile_image_url?: string | null;
  mobileimageurl?: string | null;
  image_mobile_url?: string | null;
  imagenMobile?: string | null;
  imagen_mobile?: string | null;
  mobileImage?: string | null;
  imagen?: string | null;
  url?: string | null;
  enlace?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  tipo?: string | null;
  type?: string | null;
};

const toDateOnly = (value?: string | null): Date | null => {
  if (!value) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    const parsed = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const asDayStart = (date: Date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const isActiveBanner = (banner: RawBanner, today: Date) => {
  const start = toDateOnly(banner.startDate ?? banner.fechaInicio);
  const end = toDateOnly(banner.endDate ?? banner.fechaFin);

  if (!start || !end) return false;

  const currentDay = asDayStart(today);
  return currentDay >= asDayStart(start) && currentDay <= asDayStart(end);
};

const getBannerType = (banner: RawBanner) =>
  String(banner.tipo ?? banner.type ?? "").trim().toUpperCase();

const normalizeImageValue = (value?: string | null) => {
  const raw = String(value ?? "").trim().replace(/^['\"]|['\"]$/g, "");
  if (!raw) return "";
  return getPublicImageUrl(raw) || raw;
};

const normalizeBanner = (banner: RawBanner): Banner | null => {
  const mobileImageRaw = String(
    banner.mobileImageUrl ??
      banner.mobile_image_url ??
      banner.mobileimageurl ??
      banner.image_mobile_url ??
      banner.imagenMobile ??
      banner.imagen_mobile ??
      banner.mobileImage ??
      ""
  ).trim();

  const imageUrl = normalizeImageValue(banner.imageUrl ?? banner.imagen ?? mobileImageRaw);
  const mobileImageUrl = normalizeImageValue(mobileImageRaw);

  if (!imageUrl && !mobileImageUrl) return null;

  const id = String(banner.id ?? imageUrl);
  const title = String(banner.title ?? banner.titulo ?? "Banner");
  const url = String(banner.url ?? banner.enlace ?? "");
  const tipo = getBannerType(banner);

  return {
    id,
    title,
    imageUrl: imageUrl || mobileImageUrl,
    mobileImageUrl: mobileImageUrl || undefined,
    url,
    tipo,
  };
};

export const useBanners = (
  allowedTypes: readonly string[] = DEFAULT_PUBLIC_BANNER_TYPES
) => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const normalizedAllowedTypes = useMemo(
    () =>
      allowedTypes
        .map((type) => type.trim().toUpperCase())
        .filter(Boolean),
    [allowedTypes]
  );

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        let rawBanners: RawBanner[] = [];

        const modernQuery = await supabase
          .from("Banner")
          .select("*")
          .order("createdAt", { ascending: false });

        if (!modernQuery.error && modernQuery.data && modernQuery.data.length > 0) {
          rawBanners = modernQuery.data as RawBanner[];
        } else {
          const legacyQuery = await supabase
            .from("banners")
            .select("*")
            .order("createdAt", { ascending: false });

          if (legacyQuery.error) {
            throw legacyQuery.error;
          }

          rawBanners = (legacyQuery.data || []) as RawBanner[];
        }

        const allowedTypeSet = new Set(normalizedAllowedTypes);
        const today = new Date();
        const activeBanners = rawBanners
          .filter((banner) => isActiveBanner(banner, today))
          .filter((banner) => allowedTypeSet.has(getBannerType(banner)))
          .map(normalizeBanner)
          .filter((banner): banner is Banner => !!banner);

        setBanners(activeBanners);
      } catch (error) {
        console.warn("Error cargando banners reales:", error);
        setBanners([]);
      } finally {
        setLoading(false);
      }
    };

    fetchBanners();
  }, [normalizedAllowedTypes]);

  return { banners, loading };
};
