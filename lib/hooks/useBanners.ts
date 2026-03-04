import { useEffect, useState } from "react";
import { supabase } from "../supabase";

interface Banner {
  id: string;
  title: string;
  imageUrl: string;
  url: string;
}

type RawBanner = {
  id?: string | number;
  title?: string | null;
  titulo?: string | null;
  imageUrl?: string | null;
  imagen?: string | null;
  url?: string | null;
  enlace?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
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

const normalizeBanner = (banner: RawBanner): Banner | null => {
  const imageUrl = String(banner.imageUrl ?? banner.imagen ?? "").trim();
  if (!imageUrl) return null;

  const id = String(banner.id ?? imageUrl);
  const title = String(banner.title ?? banner.titulo ?? "Banner");
  const url = String(banner.url ?? banner.enlace ?? "");

  return {
    id,
    title,
    imageUrl,
    url,
  };
};

export const useBanners = () => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);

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

        const today = new Date();
        const activeBanners = rawBanners
          .filter((banner) => isActiveBanner(banner, today))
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
  }, []);

  return { banners, loading };
};
