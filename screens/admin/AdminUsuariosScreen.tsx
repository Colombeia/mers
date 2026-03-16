import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AdminUser, fetchAdminUsers } from '../../lib/mobileApi';

const normalizeRole = (role?: string) => String(role || '').trim().toUpperCase();

const isHostRole = (role?: string) => normalizeRole(role) === 'HOST';

const isAdminRole = (role?: string) => {
  const normalizedRole = normalizeRole(role);
  return normalizedRole === 'ADMIN' || normalizedRole === 'SUPERADMIN';
};

const getRoleColor = (role?: string) => {
  const normalizedRole = normalizeRole(role);
  if (normalizedRole === 'SUPERADMIN') return '#ef4444';
  if (normalizedRole === 'ADMIN') return '#7c3aed';
  if (normalizedRole === 'HOST') return '#10b981';
  if (normalizedRole === 'BANER') return '#f59e0b';
  return '#3b82f6';
};

const getRoleLabel = (role?: string) => {
  const normalizedRole = normalizeRole(role);
  if (normalizedRole === 'SUPERADMIN') return 'Super Admin';
  if (normalizedRole === 'ADMIN') return 'Admin';
  if (normalizedRole === 'HOST') return 'Host';
  if (normalizedRole === 'BANER') return 'Baner';
  return 'Guest';
};

const isVerifiedHost = (verificationStatus?: string | null) => {
  const normalizedStatus = String(verificationStatus || '').trim().toUpperCase();
  return ['VERIFIED', 'APPROVED', 'ACTIVE', 'COMPLETED'].includes(normalizedStatus);
};

const getVerificationColor = (verificationStatus?: string | null) =>
  isVerifiedHost(verificationStatus) ? '#10b981' : '#f59e0b';

const getVerificationLabel = (verificationStatus?: string | null) => {
  if (isVerifiedHost(verificationStatus)) {
    return 'Verificado';
  }

  const normalizedStatus = String(verificationStatus || '').trim();
  if (!normalizedStatus) {
    return 'Pendiente';
  }

  return normalizedStatus;
};

const getNombreCompleto = (usuario: AdminUser) =>
  `${usuario.firstName || ''} ${usuario.lastName || ''}`.trim() || 'Sin nombre';

const getAvatarLetter = (usuario: AdminUser) => {
  const fullName = getNombreCompleto(usuario);
  const source = fullName !== 'Sin nombre' ? fullName : usuario.email;
  return source.charAt(0).toUpperCase() || 'U';
};

const AdminUsuariosScreen = () => {
  const [searchText, setSearchText] = useState('');
  const [usuarios, setUsuarios] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadUsuarios = useCallback(async (isRefresh: boolean) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const users = await fetchAdminUsers();
      setUsuarios(users);
    } catch (error) {
      Alert.alert(
        'Error',
        String((error as Error)?.message || 'No se pudieron cargar los usuarios.')
      );
    } finally {
      if (isRefresh) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadUsuarios(false);
  }, [loadUsuarios]);

  const filteredUsuarios = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return usuarios;

    return usuarios.filter((usuario) => {
      const nombre = getNombreCompleto(usuario).toLowerCase();
      const email = usuario.email.toLowerCase();
      return nombre.includes(query) || email.includes(query);
    });
  }, [searchText, usuarios]);

  const stats = useMemo(() => {
    const hosts = usuarios.filter((u) => isHostRole(u.role)).length;
    const admins = usuarios.filter((u) => isAdminRole(u.role)).length;

    return {
      total: usuarios.length,
      hosts,
      admins,
    };
  }, [usuarios]);

  const renderUsuario = ({ item }: { item: AdminUser }) => (
    <View style={styles.usuarioCard}>
      <View style={styles.usuarioInfo}>
        <View style={styles.usuarioAvatar}>
          <Text style={styles.avatarText}>{getAvatarLetter(item)}</Text>
        </View>

        <View style={styles.usuarioDetails}>
          <Text style={styles.usuarioNombre}>{getNombreCompleto(item)}</Text>

          <Text style={styles.usuarioEmail}>{item.email || 'Sin email'}</Text>

          <View style={styles.usuarioTags}>
            <View style={[styles.tag, { backgroundColor: `${getRoleColor(item.role)}20` }]}>
              <Text style={[styles.tagText, { color: getRoleColor(item.role) }]}>
                {getRoleLabel(item.role)}
              </Text>
            </View>

            {isHostRole(item.role) ? (
              <View
                style={[
                  styles.tag,
                  { backgroundColor: `${getVerificationColor(item.verificationStatus)}20` },
                ]}
              >
                <Text
                  style={[
                    styles.tagText,
                    { color: getVerificationColor(item.verificationStatus) },
                  ]}
                >
                  {getVerificationLabel(item.verificationStatus)}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.countersRow}>
            <Text style={styles.counterChip}>Homes: {item._count?.Home ?? 0}</Text>
            <Text style={styles.counterChip}>Favoritos: {item._count?.Favorite ?? 0}</Text>
            <Text style={styles.counterChip}>Reservas: {item._count?.Reservation ?? 0}</Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderListHeader = () => (
    <View>
      <View style={styles.searchBox}>
        <Feather name="search" size={18} color="#94a3b8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nombre o correo"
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
          <Text style={styles.statLabel}>Hosts</Text>
          <Text style={styles.statValue}>{stats.hosts}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Admins</Text>
          <Text style={styles.statValue}>{stats.admins}</Text>
        </View>
      </View>

    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loaderText}>Cargando usuarios...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Usuarios</Text>
        <Text style={styles.subtitle}>Gestión de cuentas en tiempo real</Text>
      </View>

      <FlatList
        data={filteredUsuarios}
        keyExtractor={(item) => item.id}
        renderItem={renderUsuario}
        ListHeaderComponent={renderListHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadUsuarios(true)}
            tintColor="#3b82f6"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="users" size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No se encontraron usuarios</Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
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
    gap: 12,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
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
    color: '#3b82f6',
  },
  usuarioCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  usuarioInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  usuarioAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  usuarioDetails: {
    flex: 1,
  },
  usuarioNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 2,
  },
  usuarioEmail: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 6,
  },
  usuarioTags: {
    flexDirection: 'row',
    gap: 6,
  },
  tag: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  countersRow: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  counterChip: {
    fontSize: 11,
    color: '#334155',
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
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

export default AdminUsuariosScreen;
