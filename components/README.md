# Sistema de Banners Publicitarios

Sistema completo de banners que sincroniza con el panel admin web.

## 📋 Estructura

```
components/
  └── BannerCarousel.tsx    # Componente carrusel responsivo
lib/
  └── hooks/
      └── useBanners.ts     # Hook para obtener banners activos
screens/
  └── HomeScreen.tsx        # Integración del carrusel
```

## 🔧 Configuración

### 1. Variables de entorno (.env)

```env
EXPO_PUBLIC_API_URL=https://tu-dominio.vercel.app
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=xxx
```

### 2. Panel Admin Web

Los banners se gestionan desde `/admin/banners` en la web con rol `BANER` o `SUPERADMIN`.

**Campos:**
- `title` (string, requerido)
- `startDate` (date, requerido)
- `endDate` (date, requerido)
- `imageUrl` (string, requerido) - URL de Supabase Storage
- `url` (string, opcional) - Destino al hacer clic
- `clientPhone` (string, opcional)
- `clientEmail` (string, opcional)
- `cost` (decimal, opcional)

### 3. Imágenes

**Formato recomendado:**
- Tamaño: `1600 x 900` px (ratio 16:9) o `1280 x 720` px
- Formato: WebP (fotos) / PNG (con texto/transparencias)
- Peso: 150-400 KB máximo
- Márgenes: Deja 8-10% en bordes para evitar recortes

**Bucket Supabase:** `images`  
**Path:** `/banners/[timestamp].[ext]`

## 📱 Características

### Mobile (< 768px)
- 1 banner por vista
- Paginación smooth
- Indicadores de página activos

### Tablet (≥ 768px)
- 2 banners visibles simultáneamente
- Scroll horizontal con snap
- Responsive automático

## 🔄 Flujo de datos

```
Admin Web → POST /api/banners → PostgreSQL
                                   ↓
Mobile App → GET /api/banners → Filtra por fecha → BannerCarousel
```

**Filtrado automático:** Solo se muestran banners donde `startDate ≤ hoy ≤ endDate`

## 📦 API Endpoint

```typescript
GET /api/banners

Response: Array<{
  id: string
  title: string
  imageUrl: string
  url: string
  createdAt: Date
}>
```

## 🎨 Personalización

### Colores del indicador
Edita en `BannerCarousel.tsx`:
```typescript
backgroundColor: index === currentIndex ? "#ea580c" : "#d1d5db"
```

### Ratio de imagen
Ajusta en `BannerCarousel.tsx`:
```typescript
height: bannerWidth / 2  // Cambiar divisor para otro ratio
```

## 🚀 Uso

El componente se integra automáticamente en `HomeScreen`:

```tsx
import { BannerCarousel } from '../components/BannerCarousel';

<BannerCarousel />
```

No requiere props, se autogestiona.

## 🐛 Troubleshooting

**Banners no aparecen:**
1. Verifica `EXPO_PUBLIC_API_URL` en `.env`
2. Confirma que hay banners activos en el rango de fechas
3. Revisa consola: `console.error` muestra errores de fetch

**Imágenes no cargan:**
1. Verifica permisos del bucket `images` en Supabase (público GET)
2. Confirma que `imageUrl` es una URL completa válida

**Click no funciona:**
1. Verifica que el campo `url` existe en el banner
2. URL debe incluir protocolo (`https://`)
