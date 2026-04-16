import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { appFetch, getPublicImageUrl, supabase } from '../lib/supabase';
import ReceiverPaymentStep from '../components/ReceiverPaymentStep';
import { Home, PaymentMethod, PaymentStatus, Reservation, ReservationStatus } from '../types';
import { VENEZUELAN_BANKS, getBankName } from '../constants/banks';

interface CheckoutScreenProps {
  route: any;
  navigation: any;
}

interface PaymentFormState {
  bankName: string;
  emisorBank: string;
  phoneNumber: string;
  cedula: string;
  referenceNumber: string;
}

interface PaymentSessionState {
  reservationId: string;
  paymentId: string;
  totalBs: number;
  bcvRate: number;
}

const MERCHANT_PHONE = '04220071320';
const MERCHANT_BANK = '0169 - R4 BANCO MICROFINANCIERO C.A.';
const MERCHANT_CEDULA = '507382060';
const TIMER_SECONDS = 5 * 60;

const getApiBaseUrl = () => {
  try {
    const extra = require('../app.json')?.expo?.extra || {};
    const rawUrl =
      process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      process.env.EXPO_PUBLIC_API_URL?.trim() ||
      extra.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      extra.EXPO_PUBLIC_API_URL?.trim() ||
      '';

    return rawUrl.replace(/\/+$/, '');
  } catch {
    return '';
  }
};

const parseBcvRateValue = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  const rawText = String(value ?? '').trim();
  if (!rawText) return 0;

  const compact = rawText.replace(/\s+/g, '');
  const hasComma = compact.includes(',');
  const hasDot = compact.includes('.');

  let normalized = compact;
  if (hasComma && hasDot) {
    normalized = compact.lastIndexOf(',') > compact.lastIndexOf('.')
      ? compact.replace(/\./g, '').replace(',', '.')
      : compact.replace(/,/g, '');
  } else if (hasComma) {
    normalized = compact.replace(',', '.');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const fetchCurrentBcvRate = async (): Promise<{ bcvRate: number; bcvRateDate?: string | null }> => {
  const apiBaseUrl = getApiBaseUrl();

  if (apiBaseUrl) {
    try {
      const response = await appFetch(`${apiBaseUrl}/api/admin/settings/bcv-rate`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });

      const rawText = await response.text();
      const payload = rawText ? JSON.parse(rawText) : null;
      const apiRate = parseBcvRateValue((payload as any)?.bcvRate);

      if (response.ok && apiRate > 0) {
        return {
          bcvRate: apiRate,
          bcvRateDate: (payload as any)?.bcvRateDate || null,
        };
      }
    } catch (error) {
      console.warn('No se pudo leer la tasa BCV desde el backend web. Se intentará con Supabase.', error);
    }
  }

  const { data: platformConfig, error: platformError } = await supabase
    .from('PlatformConfig')
    .select('bcvRate,bcvRateDate')
    .limit(1)
    .maybeSingle();

  if (platformError) {
    throw new Error('No se pudo obtener la tasa BCV del día para Pago Móvil.');
  }

  const supabaseRate = parseBcvRateValue((platformConfig as any)?.bcvRate);
  if (!Number.isFinite(supabaseRate) || supabaseRate <= 0) {
    throw new Error('No hay tasa BCV válida configurada para procesar este pago.');
  }

  return {
    bcvRate: supabaseRate,
    bcvRateDate: (platformConfig as any)?.bcvRateDate || null,
  };
};

const generateId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });

const formatMoney = (value: number) => `€${value.toFixed(2)}`;

const formatRange = (startDate: string, endDate: string) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const fmt = new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short' });
  return `${fmt.format(start)} - ${fmt.format(end)}`;
};

const getPaymentLabel = (method: PaymentMethod) => {
  const labels: Record<PaymentMethod, string> = {
    [PaymentMethod.PAGO_MOVIL]: 'Pago Móvil',
    [PaymentMethod.ZELLE]: 'Zelle',
    [PaymentMethod.TARJETA_INTERNACIONAL]: 'Tarjeta Internacional',
    [PaymentMethod.TRANSFERENCIA_BANCARIA]: 'Transferencia Bancaria',
  };
  return labels[method];
};

const getMethodIcon = (method: PaymentMethod) => {
  switch (method) {
    case PaymentMethod.PAGO_MOVIL:
      return 'smartphone';
    case PaymentMethod.ZELLE:
      return 'globe';
    case PaymentMethod.TARJETA_INTERNACIONAL:
      return 'credit-card';
    case PaymentMethod.TRANSFERENCIA_BANCARIA:
      return 'briefcase';
    default:
      return 'circle';
  }
};

export default function CheckoutScreen({ route, navigation }: CheckoutScreenProps) {
  const {
    home,
    startDate,
    endDate,
    guests,
    nights,
    subtotal,
    totalAmount,
  } = route.params as {
    home: Home;
    startDate: string;
    endDate: string;
    guests: number;
    nights: number;
    subtotal: number;
    totalAmount: number;
  };

  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(PaymentMethod.PAGO_MOVIL);
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [form, setForm] = useState<PaymentFormState>({
    bankName: 'Banesco (0134)',
    emisorBank: 'banesco_134',
    phoneNumber: '',
    cedula: '',
    referenceNumber: '',
  });
  const [acceptedConditions, setAcceptedConditions] = useState(false);
  const [paymentSession, setPaymentSession] = useState<PaymentSessionState | null>(null);
  const [timeLeft, setTimeLeft] = useState(TIMER_SECONDS);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [liveReservationStatus, setLiveReservationStatus] = useState<ReservationStatus | null>(null);
  const [livePaymentStatus, setLivePaymentStatus] = useState<PaymentStatus | null>(null);

  // Si no viene commissionPercent, leerlo de Supabase
  // La comisión no se muestra ni se calcula en el proceso de pago del guest

  const filteredBanks = VENEZUELAN_BANKS.filter((bank) =>
    bank.name.toLowerCase().includes(bankSearch.toLowerCase()) ||
    bank.code.includes(bankSearch)
  );

  const imageUrl = useMemo(() => {
    return getPublicImageUrl(home?.photo);
  }, [home?.photo]);

  const updateField = (field: keyof PaymentFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const normalizePhone = (value: string) => {
    const hasLeadingPlus = value.startsWith('+');
    const digitsOnly = value.replace(/\D/g, '');
    return `${hasLeadingPlus ? '+' : ''}${digitsOnly}`.slice(0, 14);
  };

  const normalizePhoneForBank = (value: string) => {
    let digits = value.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('58')) {
      digits = digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits;
  };

  const normalizeCedula = (value: string) => value.replace(/\D/g, '').slice(0, 12);

  const validatePaymentData = () => {
    if (!acceptedConditions) return 'Debes aceptar las condiciones para continuar.';
    if (!form.emisorBank.trim()) return 'Selecciona tu banco emisor.';
    if (!/^\+?\d{7,14}$/.test(form.phoneNumber.trim())) {
      return 'Ingresa un teléfono válido para Pago Móvil.';
    }
    if (!/^\d{5,12}$/.test(form.cedula.trim())) {
      return 'Ingresa una cédula o RIF válido.';
    }
    return null;
  };

  const hasDateConflict = (reservations: Pick<Reservation, 'startDate' | 'endDate'>[]) => {
    const selectedStart = new Date(startDate).getTime();
    const selectedEnd = new Date(endDate).getTime();

    return reservations.some((reservation) => {
      const currentStart = new Date(reservation.startDate).getTime();
      const currentEnd = new Date(reservation.endDate).getTime();

      const overlapByStart = currentStart <= selectedStart && currentEnd >= selectedStart;
      const overlapByEnd = currentStart < selectedEnd && currentEnd >= selectedEnd;
      const overlapContained = currentStart >= selectedStart && currentEnd <= selectedEnd;

      return overlapByStart || overlapByEnd || overlapContained;
    });
  };

  const checkReservationStatus = async (reservationId: string) => {
    try {
      setCheckingStatus(true);
      const [reservationResult, paymentResult] = await Promise.all([
        supabase.from('Reservation').select('status').eq('id', reservationId).maybeSingle(),
        supabase.from('Payment').select('status').eq('reservationId', reservationId).maybeSingle(),
      ]);

      if (reservationResult.error) throw reservationResult.error;
      if (paymentResult.error) throw paymentResult.error;

      setLiveReservationStatus(((reservationResult.data as any)?.status || null) as ReservationStatus | null);
      setLivePaymentStatus(((paymentResult.data as any)?.status || null) as PaymentStatus | null);
    } catch (error) {
      console.warn('No se pudo actualizar el estado del pago móvil:', error);
    } finally {
      setCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!paymentSession?.reservationId) return;

    setTimeLeft(TIMER_SECONDS);
    checkReservationStatus(paymentSession.reservationId);

    const countdownTimer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const statusTimer = setInterval(() => {
      checkReservationStatus(paymentSession.reservationId);
    }, 6000);

    return () => {
      clearInterval(countdownTimer);
      clearInterval(statusTimer);
    };
  }, [paymentSession?.reservationId]);

  const onConfirmAndPay = async () => {
    try {
      setSubmitting(true);

      const paymentValidationError = validatePaymentData();
      if (paymentValidationError) {
        Alert.alert('Datos incompletos', paymentValidationError);
        return;
      }

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;

      const userId = userData?.user?.id;
      if (!userId) {
        Alert.alert('Sesión requerida', 'Debes iniciar sesión para continuar.');
        return;
      }

      if (!home?.id) {
        Alert.alert('Error', 'No se encontró la propiedad seleccionada.');
        return;
      }

      if (new Date(endDate).getTime() <= new Date(startDate).getTime()) {
        Alert.alert('Fechas inválidas', 'El rango de fechas seleccionado no es válido.');
        return;
      }

      const { data: existingReservations, error: conflictError } = await supabase
        .from('Reservation')
        .select('startDate,endDate,status')
        .eq('homeId', home.id)
        .in('status', [ReservationStatus.PENDING, ReservationStatus.CONFIRMED]);

      if (conflictError) throw conflictError;

      if (hasDateConflict((existingReservations || []) as Pick<Reservation, 'startDate' | 'endDate'>[])) {
        Alert.alert('No disponible', 'Las fechas seleccionadas ya no están disponibles.');
        return;
      }

      const { bcvRate, bcvRateDate } = await fetchCurrentBcvRate();

      const totalBs = Number((totalAmount * bcvRate).toFixed(2));
      const subtotalBs = Number((subtotal * bcvRate).toFixed(2));
      const reservationId = generateId();
      const paymentId = generateId();

      const reservationPayload = {
        id: reservationId,
        userId,
        homeId: home.id,
        startDate,
        endDate,
        nights,
        totalAmount,
        status: ReservationStatus.PENDING,
      };

      const { error: reservationError } = await supabase.from('Reservation').insert([reservationPayload]);
      if (reservationError) throw reservationError;

      const normalizedSenderPhone = normalizePhoneForBank(form.phoneNumber);
      const normalizedSenderCedula = normalizeCedula(form.cedula);

      const paymentPayload = {
        id: paymentId,
        reservationId,
        amount: totalBs,
        subtotal: subtotalBs,
        serviceFee: 0,
        paymentMethod,
        status: PaymentStatus.PENDING,
        bankName: form.emisorBank || null,
        emisorBank: form.emisorBank || null,
        phoneNumber: normalizedSenderPhone || null,
        cedula: normalizedSenderCedula || null,
        referenceNumber: null,
        paymentDetails: {
          guests,
          nights,
          nightlyPrice: Number(home.price || 0),
          methodLabel: getPaymentLabel(paymentMethod),
          currency: 'VES',
          amountUsd: Number(totalAmount.toFixed(2)),
          amountBs: totalBs,
          subtotalUsd: Number(subtotal.toFixed(2)),
          subtotalBs,
          serviceFeeUsd: 0,
          serviceFeeBs: 0,
          bcvRateUsed: Number(bcvRate.toFixed(8)),
          bcvRateDateUsed: bcvRateDate || null,
          paymentDate: new Date().toISOString(),
        },
      };

      const { error: paymentError } = await supabase.from('Payment').insert([paymentPayload]);

      if (paymentError) {
        await supabase.from('Reservation').delete().eq('id', reservationId);
        throw paymentError;
      }

      setLiveReservationStatus(ReservationStatus.PENDING);
      setLivePaymentStatus(PaymentStatus.PENDING);
      setPaymentSession({
        reservationId,
        paymentId,
        totalBs,
        bcvRate,
      });
    } catch (error: any) {
      console.error('Error en checkout:', error);
      Alert.alert('Error', error?.message || 'No se pudo completar el checkout');
    } finally {
      setSubmitting(false);
    }
  };

  const paymentMethods = [PaymentMethod.PAGO_MOVIL];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.pageTitle}>Confirmar y Pagar</Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Alojamiento entero</Text>
          <Text style={styles.cardTitle}>{home.title || 'Propiedad'}</Text>
          {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.propertyImage} /> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tu reserva</Text>
          <View style={styles.infoRow}>
            <View>
              <Text style={styles.infoTitle}>Fechas</Text>
              <Text style={styles.infoText}>{formatRange(startDate, endDate)}</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.editText}>Editar</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoRow}>
            <View>
              <Text style={styles.infoTitle}>Huéspedes</Text>
              <Text style={styles.infoText}>{guests} huésped{guests > 1 ? 'es' : ''}</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Text style={styles.editText}>Editar</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Detalle del precio</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>€{Number(home.price || 0)} × {nights} noche{nights > 1 ? 's' : ''} × {guests} huésped{guests > 1 ? 'es' : ''}</Text>
            <Text style={styles.priceValue}>{formatMoney(subtotal)}</Text>
          </View>
          <View style={styles.totalDivider} />
          <View style={styles.priceRow}>
            <Text style={styles.totalLabel}>Total (EUR)</Text>
            <Text style={styles.totalValue}>{formatMoney(totalAmount)}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{paymentSession ? 'Datos del pago' : 'Cómo quieres pagar'}</Text>

          {paymentSession ? (
            <ReceiverPaymentStep
              reservationId={paymentSession.reservationId}
              merchantPhone={MERCHANT_PHONE}
              merchantBank={MERCHANT_BANK}
              merchantCedula={MERCHANT_CEDULA}
              totalBs={paymentSession.totalBs}
              bcvRate={paymentSession.bcvRate}
              timeLeft={timeLeft}
              checkingStatus={checkingStatus}
              reservationStatus={liveReservationStatus}
              paymentStatus={livePaymentStatus}
              onRefreshStatus={() => checkReservationStatus(paymentSession.reservationId)}
              onViewReservation={() => {
                const parentNavigation = navigation.getParent?.();
                if (parentNavigation?.navigate) {
                  parentNavigation.navigate('Reservas', {
                    screen: 'ReservationDetail',
                    params: { reservationId: paymentSession.reservationId },
                  });
                  return;
                }

                navigation.navigate('ReservationDetail', {
                  reservationId: paymentSession.reservationId,
                });
              }}
              onRetry={() => {
                setPaymentSession(null);
                setLiveReservationStatus(null);
                setLivePaymentStatus(null);
                setTimeLeft(TIMER_SECONDS);
              }}
            />
          ) : (
            <>
              {paymentMethods.map((method) => {
                const selected = paymentMethod === method;
                return (
                  <TouchableOpacity
                    key={method}
                    style={[styles.methodItem, selected && styles.methodItemSelected]}
                    onPress={() => setPaymentMethod(method)}
                  >
                    <View style={styles.methodLeft}>
                      <Feather name={getMethodIcon(method)} size={18} color="#334155" />
                      <Text style={styles.methodText}>{getPaymentLabel(method)}</Text>
                    </View>
                    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                      {selected ? <View style={styles.radioInner} /> : null}
                    </View>
                  </TouchableOpacity>
                );
              })}

              <View style={styles.paymentFormSection}>
                <View style={styles.paymentAlertBox}>
                  <Text style={styles.paymentAlertTitle}>Lee con atención antes de continuar</Text>
                  <Text style={styles.paymentAlertText}>• Tendrás hasta 5 minutos para realizar el pago cuando se revelen los datos del comercio.</Text>
                  <Text style={styles.paymentAlertText}>• Debes pagar el monto completo en una sola operación.</Text>
                  <Text style={styles.paymentAlertText}>• La reserva quedará pendiente hasta que R4 Consulta y R4 Notifica acrediten la transferencia.</Text>

                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setAcceptedConditions((prev) => !prev)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.checkboxSquare, acceptedConditions && styles.checkboxSquareActive]}>
                      {acceptedConditions ? <Feather name="check" size={14} color="#ffffff" /> : null}
                    </View>
                    <Text style={styles.checkboxText}>Entiendo y acepto estas condiciones</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.inputLabel}>Tu Cédula o RIF</Text>
                <TextInput
                  style={styles.input}
                  placeholder="12345678"
                  keyboardType="number-pad"
                  value={form.cedula}
                  onChangeText={(value) => updateField('cedula', normalizeCedula(value))}
                />

                <Text style={styles.inputLabel}>Tu Banco Emisor</Text>
                <TouchableOpacity
                  style={styles.bankSelector}
                  onPress={() => {
                    setBankSearch('');
                    setShowBankModal(true);
                  }}
                >
                  <Text style={styles.bankSelectorText}>{getBankName(form.emisorBank)}</Text>
                  <Feather name="chevron-down" size={20} color="#64748b" />
                </TouchableOpacity>

                <Text style={styles.inputLabel}>Tu Teléfono</Text>
                <TextInput
                  style={styles.input}
                  placeholder="+584141234567"
                  keyboardType="phone-pad"
                  value={form.phoneNumber}
                  onChangeText={(value) => updateField('phoneNumber', normalizePhone(value))}
                />

                <Text style={styles.helperNotice}>
                  Al pulsar el botón se crea la reserva pendiente y luego se muestran los datos exactos del comercio para completar el Pago Móvil.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.confirmButton, submitting && styles.confirmButtonDisabled]}
                onPress={onConfirmAndPay}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.confirmButtonText}>Ver datos y pagar</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
      <Modal
        visible={showBankModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowBankModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Selecciona tu banco</Text>
              <TextInput
                style={styles.bankSearchInput}
                placeholder="Buscar banco o código..."
                value={bankSearch}
                onChangeText={setBankSearch}
                placeholderTextColor="#94a3b8"
              />
            </View>
            <FlatList
              data={filteredBanks}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.bankItem, form.emisorBank === item.value && styles.bankItemSelected]}
                  onPress={() => {
                    updateField('emisorBank', item.value);
                    updateField('bankName', getBankName(item.value));
                    setShowBankModal(false);
                    setBankSearch('');
                  }}
                >
                  <Text style={styles.bankItemText}>{item.name}</Text>
                  <Text style={styles.bankItemCode}>Código: {item.code}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  pageTitle: {
    fontSize: 34,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
  },
  cardLabel: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 6,
  },
  cardTitle: {
    fontSize: 28,
    color: '#0f172a',
    fontWeight: '700',
    marginBottom: 10,
  },
  propertyImage: {
    width: '100%',
    height: 170,
    borderRadius: 10,
  },
  sectionTitle: {
    fontSize: 30,
    color: '#0f172a',
    fontWeight: '700',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  infoTitle: {
    fontSize: 24,
    color: '#0f172a',
    fontWeight: '600',
  },
  infoText: {
    fontSize: 22,
    color: '#334155',
    marginTop: 2,
  },
  editText: {
    fontSize: 20,
    color: '#0f172a',
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 12,
  },
  priceLabel: {
    flex: 1,
    fontSize: 20,
    color: '#334155',
  },
  priceValue: {
    fontSize: 24,
    color: '#0f172a',
    fontWeight: '600',
  },
  totalDivider: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    marginVertical: 8,
  },
  totalLabel: {
    fontSize: 26,
    color: '#0f172a',
    fontWeight: '700',
  },
  totalValue: {
    fontSize: 30,
    color: '#f97316',
    fontWeight: '800',
  },
  methodItem: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  methodItemSelected: {
    borderColor: '#f97316',
    backgroundColor: '#fff7ed',
  },
  methodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  methodText: {
    fontSize: 21,
    color: '#0f172a',
    fontWeight: '600',
  },
  paymentFormSection: {
    marginTop: 12,
    marginBottom: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioOuterSelected: {
    borderColor: '#f97316',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#f97316',
  },
  paymentInfoBox: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
    marginVertical: 10,
  },
  paymentInfoSubtitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  paymentInfoText: {
    fontSize: 18,
    color: '#334155',
    marginBottom: 2,
  },
  inputLabel: {
    fontSize: 21,
    color: '#0f172a',
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 20,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  bankSelector: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  bankSelectorText: {
    fontSize: 20,
    color: '#0f172a',
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingTop: 16,
  },
  modalHeader: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
  },
  bankSearchInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 18,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  bankItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  bankItemSelected: {
    backgroundColor: '#fef3c7',
  },
  bankItemText: {
    fontSize: 18,
    color: '#0f172a',
    fontWeight: '500',
  },
  bankItemCode: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 2,
  },
  paymentAlertBox: {
    borderWidth: 2,
    borderColor: '#fca5a5',
    backgroundColor: '#fff1f2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  paymentAlertTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#b91c1c',
    marginBottom: 8,
  },
  paymentAlertText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#7f1d1d',
    marginBottom: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  checkboxSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ef4444',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSquareActive: {
    backgroundColor: '#dc2626',
  },
  checkboxText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#7f1d1d',
  },
  helperNotice: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#92400e',
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 10,
    padding: 10,
  },
  confirmButton: {
    marginTop: 18,
    backgroundColor: '#f97316',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    opacity: 0.6,
  },
  confirmButtonText: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '700',
  },
});
