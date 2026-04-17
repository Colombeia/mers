import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import {
  createWithdrawalRequest,
  formatCurrencyAmount,
  getHostWithdrawals,
  getMethodsForCurrency,
  getWithdrawalStatusColor,
  getWithdrawalStatusLabel,
} from '../lib/hostWithdrawals';
import {
  CreateWithdrawalPayload,
  HostWithdrawalsResponse,
  WalletBalance,
  WithdrawalCurrency,
  WithdrawalMethod,
  WithdrawalRequest,
  WithdrawalStatus,
} from '../types';

// ─── Tipos de filtro UI ───────────────────────────────────────────────────────

type FilterTab = 'all' | 'pending' | 'approved' | 'cancelled';

const FILTER_LABELS: Record<FilterTab, string> = {
  all: 'Todo',
  pending: 'Pendiente',
  approved: 'Aprobado',
  cancelled: 'Cancelado',
};

const CURRENCY_ORDER: WithdrawalCurrency[] = [WithdrawalCurrency.VES, WithdrawalCurrency.USD];

const matchesFilter = (status: WithdrawalStatus, filter: FilterTab): boolean => {
  switch (filter) {
    case 'pending':
      return status === WithdrawalStatus.PENDING || status === WithdrawalStatus.PROCESSING;
    case 'approved':
      return status === WithdrawalStatus.COMPLETED;
    case 'cancelled':
      return status === WithdrawalStatus.REJECTED;
    default:
      return true;
  }
};

// ─── Sub-componentes ──────────────────────────────────────────────────────────

interface WalletCardProps {
  currency: WithdrawalCurrency;
  balance: WalletBalance;
}

function WalletCard({ currency, balance }: WalletCardProps) {
  const fmt = (n: number) => formatCurrencyAmount(n, currency);
  const currencyLabel = currency === WithdrawalCurrency.USD ? 'EUR' : 'Bs';
  return (
    <View style={styles.walletCard}>
      <Text style={styles.walletCurrency}>{currencyLabel}</Text>
      <View style={styles.walletRow}>
        <View style={styles.walletStat}>
          <Text style={styles.walletStatLabel}>Disponible</Text>
          <Text style={[styles.walletStatValue, { color: '#22c55e' }]}>
            {fmt(balance.availableToWithdraw)}
          </Text>
        </View>
        <View style={styles.walletDivider} />
        <View style={styles.walletStat}>
          <Text style={styles.walletStatLabel}>Retirado</Text>
          <Text style={styles.walletStatValue}>{fmt(balance.totalWithdrawn)}</Text>
        </View>
        {balance.pendingRelease > 0 && (
          <>
            <View style={styles.walletDivider} />
            <View style={styles.walletStat}>
              <Text style={styles.walletStatLabel}>En liberación</Text>
              <Text style={[styles.walletStatValue, { color: '#f59e0b' }]}>
                {fmt(balance.pendingRelease)}
              </Text>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

interface WithdrawalRowProps {
  item: WithdrawalRequest;
}

function WithdrawalRow({ item }: WithdrawalRowProps) {
  const color = getWithdrawalStatusColor(item.status);
  const label = getWithdrawalStatusLabel(item.status);
  const fmt = formatCurrencyAmount(item.amount, item.currency);
  const date = new Date(item.createdAt).toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Text style={styles.rowAmount}>{fmt}</Text>
        <Text style={styles.rowMeta}>
          {item.paymentMethod} · {date}
        </Text>
        {item.adminNotes ? (
          <Text style={styles.rowNotes} numberOfLines={1}>
            Nota: {item.adminNotes}
          </Text>
        ) : null}
      </View>
      <View style={[styles.statusBadge, { backgroundColor: `${color}20`, borderColor: color }]}>
        <Text style={[styles.statusText, { color }]}>{label}</Text>
      </View>
    </View>
  );
}

// ─── Modal de solicitud ───────────────────────────────────────────────────────

interface NewWithdrawalModalProps {
  visible: boolean;
  wallets: HostWithdrawalsResponse['wallets'];
  onClose: () => void;
  onSuccess: () => void;
}

function NewWithdrawalModal({ visible, wallets, onClose, onSuccess }: NewWithdrawalModalProps) {
  const [currency, setCurrency] = useState<WithdrawalCurrency>(WithdrawalCurrency.VES);
  const [method, setMethod] = useState<WithdrawalMethod>(WithdrawalMethod.ZELLE);
  const [amount, setAmount] = useState('');
  const [details, setDetails] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const availableMethods = getMethodsForCurrency(currency);
  const currentBalance = wallets[currency];

  const getDefaultAmount = (value: number): string => {
    if (!Number.isFinite(value) || value <= 0) {
      return '';
    }
    return value.toFixed(2);
  };

  useEffect(() => {
    if (!visible) return;

    setAmount(getDefaultAmount(currentBalance.availableToWithdraw));
  }, [visible, currency, currentBalance.availableToWithdraw]);

  const handleCurrencyChange = (c: WithdrawalCurrency) => {
    setCurrency(c);
    const methods = getMethodsForCurrency(c);
    setMethod(methods[0]);
    setAmount(getDefaultAmount(wallets[c].availableToWithdraw));
    setDetails({});
  };

  const detailFields = useCallback((): Array<{ key: string; label: string; placeholder: string }> => {
    switch (method) {
      case WithdrawalMethod.ZELLE:
        return [
          { key: 'email', label: 'Email Zelle', placeholder: 'correo@ejemplo.com' },
          { key: 'name', label: 'Nombre titular', placeholder: 'Nombre completo' },
        ];
      case WithdrawalMethod.PAGO_MOVIL:
        return [
          { key: 'bank', label: 'Banco', placeholder: '0102 - Bancamiga' },
          { key: 'phone', label: 'Teléfono', placeholder: '04XX-XXXXXXX' },
          { key: 'cedula', label: 'Cédula', placeholder: 'V-XXXXXXXX' },
        ];
      case WithdrawalMethod.TRANSFERENCIA:
        return [
          { key: 'bank', label: 'Banco', placeholder: 'Nombre del banco' },
          { key: 'accountNumber', label: 'Nro. de cuenta', placeholder: 'XXXX-XXXX-XXXX' },
          { key: 'name', label: 'Titular', placeholder: 'Nombre completo' },
        ];
      default:
        return [];
    }
  }, [method]);

  const handleSubmit = async () => {
    const numAmount = parseFloat(amount.replace(',', '.'));
    if (isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Error', 'Ingresa un monto válido mayor a 0.');
      return;
    }
    // Solo validar balance si tenemos datos reales (> 0); si es 0 el backend valida
    if (currentBalance.availableToWithdraw > 0 && numAmount > currentBalance.availableToWithdraw) {
      Alert.alert(
        'Error',
        `El monto excede el disponible (${formatCurrencyAmount(
          currentBalance.availableToWithdraw,
          currency
        )}).`
      );
      return;
    }
    const fields = detailFields();
    for (const f of fields) {
      if (!details[f.key]?.trim()) {
        Alert.alert('Error', `El campo "${f.label}" es obligatorio.`);
        return;
      }
    }

    const payload: CreateWithdrawalPayload = {
      amount: numAmount,
      currency,
      paymentMethod: method,
      paymentDetails: details,
    };

    setSubmitting(true);
    try {
      await createWithdrawalRequest(payload);
      Alert.alert('Solicitud enviada', 'Tu solicitud de retiro fue registrada exitosamente.');
      setAmount('');
      setDetails({});
      onSuccess();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'No se pudo enviar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Solicitar retiro</Text>
          <TouchableOpacity onPress={onClose} style={styles.modalClose}>
            <Feather name="x" size={22} color="#1e293b" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
          {/* Moneda */}
          <Text style={styles.fieldLabel}>Moneda</Text>
          <View style={styles.chipRow}>
            {CURRENCY_ORDER.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.chip, currency === c && styles.chipActive]}
                onPress={() => handleCurrencyChange(c)}
              >
                <Text style={[styles.chipText, currency === c && styles.chipTextActive]}>
                  {c === WithdrawalCurrency.USD ? 'EUR' : 'Bs'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Balance informativo */}
          <View style={styles.balanceInfo}>
            <Feather name="info" size={14} color="#64748b" />
            <Text style={styles.balanceInfoText}>
              Disponible:{' '}
              <Text style={{ fontWeight: '700', color: '#22c55e' }}>
                {formatCurrencyAmount(currentBalance.availableToWithdraw, currency)}
              </Text>
            </Text>
          </View>

          {/* Método */}
          <Text style={styles.fieldLabel}>Método de pago</Text>
          <View style={styles.chipRow}>
            {availableMethods.map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.chip, method === m && styles.chipActive]}
                onPress={() => { setMethod(m); setDetails({}); }}
              >
                <Text style={[styles.chipText, method === m && styles.chipTextActive]}>
                  {m.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Monto */}
          <Text style={styles.fieldLabel}>
            Monto ({currency === WithdrawalCurrency.USD ? 'EUR' : 'Bs'})
          </Text>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor="#94a3b8"
          />

          {/* Campos dinámicos */}
          {detailFields().map((f) => (
            <View key={f.key}>
              <Text style={styles.fieldLabel}>{f.label}</Text>
              <TextInput
                style={styles.input}
                value={details[f.key] ?? ''}
                onChangeText={(v) => setDetails((prev) => ({ ...prev, [f.key]: v }))}
                placeholder={f.placeholder}
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />
            </View>
          ))}

          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.submitBtnText}>Enviar solicitud</Text>
            )}
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Pantalla principal ───────────────────────────────────────────────────────

interface Props {
  navigation: any;
}

export default function HostWithdrawalsScreen({ navigation }: Props) {
  const [data, setData] = useState<HostWithdrawalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [showModal, setShowModal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await getHostWithdrawals();
      setData(result);
    } catch (err: any) {
      setError(err?.message || 'Error al cargar retiros.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const filteredWithdrawals: WithdrawalRequest[] =
    data?.withdrawals.filter((w) => matchesFilter(w.status, activeFilter)) ?? [];

  const hasFundsToWithdraw = Boolean(
    data && (
      (data.wallets.VES?.availableToWithdraw ?? 0) > 0 ||
      (data.wallets.USD?.availableToWithdraw ?? 0) > 0
    )
  );

  const handleOpenWithdrawalModal = () => {
    if (!hasFundsToWithdraw) {
      Alert.alert('Sin fondos pendientes', 'No tienes fondos pendientes para retirar en este momento.');
      return;
    }

    setShowModal(true);
  };

  const handleModalSuccess = () => {
    setShowModal(false);
    loadData();
  };

  if (loading) return <AnimatedSplash />;

  if (error) {
    return (
      <View style={styles.centered}>
        <Feather name="alert-circle" size={40} color="#ef4444" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={loadData}>
          <Text style={styles.retryBtnText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Logo */}
      <View style={styles.logoContainer}>
        <Image
          source={require('../assets/zercalogo.webp')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Retiros</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={handleOpenWithdrawalModal}
        >
          <Feather name="plus" size={16} color="#fff" />
          <Text style={styles.newBtnText}>Solicitar</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredWithdrawals}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            {/* Wallet cards */}
            {data && (
              <View style={styles.wallets}>
                <WalletCard currency={WithdrawalCurrency.VES} balance={data.wallets.VES} />
                <WalletCard currency={WithdrawalCurrency.USD} balance={data.wallets.USD} />
              </View>
            )}

            {/* Filtros */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filtersScroll}
              contentContainerStyle={styles.filtersContent}
            >
              {(Object.keys(FILTER_LABELS) as FilterTab[]).map((f) => (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
                  onPress={() => setActiveFilter(f)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === f && styles.filterChipTextActive,
                    ]}
                  >
                    {FILTER_LABELS[f]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sectionTitle}>
              Historial{filteredWithdrawals.length > 0 ? ` (${filteredWithdrawals.length})` : ''}
            </Text>
          </>
        }
        renderItem={({ item }) => <WithdrawalRow item={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="inbox" size={36} color="#cbd5e1" />
            <Text style={styles.emptyText}>Sin retiros en este filtro</Text>
          </View>
        }
      />

      {data && (
        <NewWithdrawalModal
          visible={showModal}
          wallets={data.wallets}
          onClose={() => setShowModal(false)}
          onSuccess={handleModalSuccess}
        />
      )}
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  loadingText: { color: '#64748b', marginTop: 8 },
  errorText: { color: '#ef4444', textAlign: 'center', marginTop: 8 },
  retryBtn: {
    marginTop: 12,
    backgroundColor: '#ea580c',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryBtnText: { color: '#fff', fontWeight: '600' },

  logoContainer: {
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  logo: {
    width: 150,
    height: 75,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 56 : 16,
    paddingBottom: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1e293b' },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ea580c',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  newBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },

  // List
  listContent: { paddingBottom: 32 },

  // Wallets
  wallets: { padding: 16, gap: 12 },
  walletCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  walletCurrency: { fontSize: 13, fontWeight: '700', color: '#64748b', marginBottom: 12 },
  walletRow: { flexDirection: 'row', alignItems: 'center' },
  walletStat: { flex: 1, alignItems: 'center' },
  walletStatLabel: { fontSize: 11, color: '#94a3b8', marginBottom: 4 },
  walletStatValue: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  walletDivider: { width: 1, height: 32, backgroundColor: '#e2e8f0', marginHorizontal: 8 },

  // Filters
  filtersScroll: { maxHeight: 48 },
  filtersContent: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: { backgroundColor: '#fff7ed', borderColor: '#ea580c' },
  filterChipText: { fontSize: 13, color: '#64748b' },
  filterChipTextActive: { color: '#ea580c', fontWeight: '600' },

  // Section
  sectionTitle: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#fff',
  },
  rowLeft: { flex: 1, marginRight: 12 },
  rowAmount: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 2 },
  rowMeta: { fontSize: 12, color: '#94a3b8' },
  rowNotes: { fontSize: 11, color: '#f59e0b', marginTop: 2 },
  statusBadge: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: { fontSize: 12, fontWeight: '600' },
  separator: { height: 1, backgroundColor: '#f1f5f9', marginHorizontal: 16 },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText: { color: '#94a3b8', fontSize: 14 },

  // Modal
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  modalClose: { padding: 4 },
  modalBody: { backgroundColor: '#f8fafc', flex: 1, padding: 16 },

  // Form
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: { backgroundColor: '#fff7ed', borderColor: '#ea580c' },
  chipText: { fontSize: 13, color: '#64748b' },
  chipTextActive: { color: '#ea580c', fontWeight: '700' },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1e293b',
  },
  balanceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  balanceInfoText: { fontSize: 13, color: '#64748b' },
  submitBtn: {
    marginTop: 24,
    backgroundColor: '#ea580c',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
