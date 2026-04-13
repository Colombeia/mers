import React, { useMemo } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

export interface OsmLeafletMarker {
  id: string;
  latitude: number;
  longitude: number;
  label?: string;
  variant?: 'chip' | 'dot';
}

interface OsmLeafletMapProps {
  center: {
    latitude: number;
    longitude: number;
  };
  zoom: number;
  markers: OsmLeafletMarker[];
  style?: StyleProp<ViewStyle>;
  onMarkerPress?: (markerId: string) => void;
  onMapPress?: (coords?: { latitude: number; longitude: number }) => void;
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export default function OsmLeafletMap({
  center,
  zoom,
  markers,
  style,
  onMarkerPress,
  onMapPress,
}: OsmLeafletMapProps) {
  const html = useMemo(() => {
    const payload = {
      center,
      zoom,
      markers: markers.map((marker) => ({
        ...marker,
        label: marker.label ? escapeHtml(marker.label) : '',
      })),
    };

    return `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin=""
    />
    <style>
      html, body, #map {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: #f8fafc;
      }

      .marker-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 34px;
        height: 30px;
        border-radius: 999px;
        padding: 0 10px;
        background: #ffffff;
        border: 1px solid #dbe4ee;
        color: #111827;
        font-size: 12px;
        font-weight: 700;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.2);
        white-space: nowrap;
      }

      .marker-dot {
        width: 14px;
        height: 14px;
        border-radius: 999px;
        background: #2563eb;
        border: 2px solid #ffffff;
        box-shadow: 0 2px 6px rgba(37, 99, 235, 0.35);
      }

      .leaflet-container {
        font: 12px/1.4 -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif;
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
    ></script>
    <script>
      const payload = ${JSON.stringify(payload)};

      const map = L.map('map', {
        zoomControl: true,
        attributionControl: true,
      }).setView([payload.center.latitude, payload.center.longitude], payload.zoom);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
        subdomains: 'abcd',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      }).addTo(map);

      const post = (message) => {
        if (!window.ReactNativeWebView || !window.ReactNativeWebView.postMessage) return;
        window.ReactNativeWebView.postMessage(JSON.stringify(message));
      };

      map.on('click', (event) => {
        post({
          type: 'map-press',
          latitude: event?.latlng?.lat,
          longitude: event?.latlng?.lng,
        });
      });

      payload.markers.forEach((marker) => {
        const variant = marker.variant || 'chip';

        if (variant === 'dot') {
          const dotIcon = L.divIcon({
            className: '',
            html: '<div class="marker-dot"></div>',
            iconSize: [14, 14],
            iconAnchor: [7, 7],
          });

          L.marker([marker.latitude, marker.longitude], { icon: dotIcon }).addTo(map);
          return;
        }

        const chipIcon = L.divIcon({
          className: '',
          html: '<div class="marker-chip">' + (marker.label || 'Z') + '</div>',
          iconSize: [64, 30],
          iconAnchor: [32, 15],
        });

        const item = L.marker([marker.latitude, marker.longitude], { icon: chipIcon }).addTo(map);
        item.on('click', (event) => {
          if (event?.originalEvent) {
            L.DomEvent.stopPropagation(event.originalEvent);
          }
          post({ type: 'marker-press', id: marker.id });
        });
      });
    </script>
  </body>
</html>
`;
  }, [center, markers, zoom]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data);
      if (parsed?.type === 'marker-press' && typeof parsed.id === 'string') {
        onMarkerPress?.(parsed.id);
      }

      if (parsed?.type === 'map-press') {
        const latitude = Number(parsed?.latitude);
        const longitude = Number(parsed?.longitude);
        if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
          onMapPress?.({ latitude, longitude });
          return;
        }
        onMapPress?.();
      }
    } catch {
      // Ignore malformed events from the webview.
    }
  };

  return (
    <WebView
      originWhitelist={['*']}
      source={{ html }}
      style={[styles.map, style]}
      onMessage={handleMessage}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      setSupportMultipleWindows={false}
      mixedContentMode="always"
      scrollEnabled={false}
    />
  );
}

const styles = StyleSheet.create({
  map: {
    width: '100%',
    height: '100%',
    backgroundColor: '#f8fafc',
  },
});
