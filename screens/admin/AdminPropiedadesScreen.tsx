import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { formatCategoryNames, toCategoryNames } from '../../lib/homeCategories';
import { getPublicImageUrl, supabase } from '../../lib/supabase';
import { Home, PublishStatus } from '../../types';

type AdminPropertyStatus = 'aprobada' | 'pendiente' | 'rechazada' | 'borrador';

const getEstado = (publishStatus?: PublishStatus | null): AdminPropertyStatus => {
  if (publishStatus === PublishStatus.APPROVED) return 'aprobada';
  if (publishStatus === PublishStatus.PENDING_APPROVAL) return 'pendiente';
  if (publishStatus === PublishStatus.REJECTED) return 'rechazada';
  return 'borrador';
};

const getEstadoColor = (estado: AdminPropertyStatus) => {
  if (estado === 'aprobada') return '#10b981';
  if (estado === 'pendiente') return '#f59e0b';
  if (estado === 'rechazada') return '#ef4444';
  return '#64748b';
};

const getEstadoLabel = (estado: AdminPropertyStatus) => {
  if (estado === 'aprobada') return 'Aprobada';
  if (estado === 'pendiente') return 'Pendiente';
  if (estado === 'rechazada') return 'Rechazada';
  return 'Borrador';
};

const getUbicacion = (propiedad: Home) => {
  const location = [propiedad.municipality, propiedad.country].filter(Boolean).join(', ');
  if (location) return location;
  if (propiedad.exactAddress) return propiedad.exactAddress;
  return 'Sin ubicación';
};

const getPrecio = (price?: number | null) => `$${Math.round(Number(price || 0))}/noche`;

const AdminPropiedadesScreen = () => {
  const [searchText, setSearchText] = useState('');
  const [propiedades, setPropiedades] = useState<Home[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadPropiedades = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage(null);

    try {
      const { data, error } = await supabase
        .from('Home')
        .select('*')
        .order('createdAt', { ascending: false });

      if (error) {
        throw error;
      }

      setPropiedades((data || []) as Home[]);
    } catch (error) {
      setErrorMessage('No se pudieron cargar las propiedades del panel admin.');
      console.error('Error cargando propiedades admin:', error);
    } finally {
      if (isRefresh) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadPropiedades();
  }, [loadPropiedades]);

  const filteredPropiedades = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return propiedades;

    return propiedades.filter((p) => {
      const haystack = [
        p.title,
        p.exactAddress,
        p.municipality,
        p.country,
        toCategoryNames(p.categoryName).join(' '),
        p.userId,
      ]
        .map((value) => String(value || '').toLowerCase())
        .join(' ');

      return haystack.includes(query);
    });
  }, [propiedades, searchText]);

  const stats = useMemo(() => {
    return {
      total: propiedades.length,
      aprobadas: propiedades.filter((p) => getEstado(p.publishStatus) === 'aprobada').length,
      pendientes: propiedades.filter((p) => getEstado(p.publishStatus) === 'pendiente').length,
      rechazadas: propiedades.filter((p) => getEstado(p.publishStatus) === 'rechazada').length,
    };
  }, [propiedades]);

  const renderPropiedad = ({ item }: { item: Home }) => {
    const estado = getEstado(item.publishStatus);
    const estadoColor = getEstadoColor(estado);
    const imageUrl = getPublicImageUrl(item.photo);

    return (
      <View style={styles.propiedadCard}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.propiedadImage} resizeMode="cover" />
        ) : (
          <View style={[styles.propiedadImage, styles.propiedadImagePlaceholder]}>
            <Feather name="image" size={32} color="#cbd5e1" />
          </View>
        )}

        <View style={styles.propiedadInfo}>
          <Text style={styles.propiedadTitulo} numberOfLines={1}>
            {item.title || 'Sin título'}
          </Text>

          <View style={styles.propiedadDetails}>
            <Feather name="map-pin" size={14} color="#64748b" />
            <Text style={styles.propiedadUbicacion} numberOfLines={1}>
              {getUbicacion(item)}
            </Text>
          </View>

          <Text style={styles.propiedadPrecio}>{getPrecio(item.price)}</Text>

          <Text style={styles.categoriaText} numberOfLines={1}>
            Categoría: {formatCategoryNames(item.categoryName)}
          </Text>

          <View style={styles.propiedadFooter}>
            <Text style={styles.propiedadAnfitrion} numberOfLines={1}>
              Host: {item.userId || 'Sin anfitrión'}
            </Text>
            <View style={[styles.estadoTag, { backgroundColor: `${estadoColor}20` }]}>
              <Text style={[styles.estadoText, { color: estadoColor }]}>{getEstadoLabel(estado)}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.actionIcon} activeOpacity={0.7}>
          <Feather name="more-vertical" size={20} color="#cbd5e1" />
        </TouchableOpacity>
      </View>
    );
  };

  const renderHeader = () => (
    <View>
      <View style={styles.searchBox}>
        <Feather name="search" size={18} color="#94a3b8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por título, ubicación, categoría o host"
          value={searchText}
          onChangeText={setSearchText}
          placeholderTextColor="#cbd5e1"
          autoCapitalize="none"
        />
      </View>

      <View style={styles.stats}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Total</Text>
          <Text style={styles.statValue}>{stats.total}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Aprobadas</Text>
          <Text style={styles.statValue}>{stats.aprobadas}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Pendientes</Text>
          <Text style={styles.statValue}>{stats.pendientes}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Rechazadas</Text>
          <Text style={styles.statValue}>{stats.rechazadas}</Text>
        </View>
      </View>

      {errorMessage ? (
        <View style={styles.errorBox}>
          <Feather name="alert-circle" size={18} color="#dc2626" />
          <View style={styles.errorContent}>
            <Text style={styles.errorTitle}>Error cargando propiedades</Text>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
          <TouchableOpacity onPress={() => loadPropiedades()}>
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#10b981" />
          <Text style={styles.loaderText}>Cargando propiedades...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Propiedades</Text>
        <Text style={styles.subtitle}>Gestión de propiedades en tiempo real</Text>
      </View>

      <FlatList
        data={filteredPropiedades}
        renderItem={renderPropiedad}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadPropiedades(true)}
            tintColor="#10b981"
          />
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="home" size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No se encontraron propiedades</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 14,
    color: '#64748b',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingBottom: 30,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: '#0f172a',
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statItem: {
    width: '47%',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#10b981',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorContent: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#b91c1c',
    marginBottom: 2,
  },
  errorText: {
    fontSize: 12,
    color: '#991b1b',
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },
  propiedadCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    gap: 12,
  },
  propiedadImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  propiedadImagePlaceholder: {
    backgroundColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  propiedadInfo: {
    flex: 1,
  },
  propiedadTitulo: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  propiedadDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  propiedadUbicacion: {
    fontSize: 12,
    color: '#64748b',
  },
  propiedadPrecio: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f97316',
    marginBottom: 6,
  },
  categoriaText: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 4,
  },
  propiedadFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  propiedadAnfitrion: {
    fontSize: 11,
    color: '#94a3b8',
    flex: 1,
  },
  estadoTag: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  estadoText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionIcon: {
    padding: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 12,
  },
});

export default AdminPropiedadesScreen;
