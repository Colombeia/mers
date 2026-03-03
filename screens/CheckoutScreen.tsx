import React, { useMemo, useState } from 'react';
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
import { getPublicImageUrl, supabase } from '../lib/supabase';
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
  zilliUsername?: string;
}

const generateId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });

const formatMoney = (value: number) => `$${value.toFixed(2)}`;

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
    [PaymentMethod.ZILLI]: 'Zilli',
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
    case PaymentMethod.ZILLI:
      return 'credit-card';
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
    serviceFee,
    totalAmount,
  } = route.params as {
    home: Home;
    startDate: string;
    endDate: string;
    guests: number;
    nights: number;
    subtotal: number;
    serviceFee: number;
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
    zilliUsername: '',
  });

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

  const validatePaymentData = () => {
    if (paymentMethod === PaymentMethod.PAGO_MOVIL) {
      if (!form.emisorBank.trim()) return 'Selecciona o escribe el banco emisor';
      if (!form.phoneNumber.trim()) return 'Ingresa el teléfono';
      if (!form.referenceNumber.trim()) return 'Ingresa el número de referencia';
    }

    if (paymentMethod === PaymentMethod.TRANSFERENCIA_BANCARIA) {
      if (!form.emisorBank.trim()) return 'Selecciona tu banco emisor';
      if (!form.phoneNumber.trim()) return 'Ingresa tu teléfono';
      if (!form.referenceNumber.trim()) return 'Ingresa el número de referencia';
    }

    if (paymentMethod === PaymentMethod.ZILLI) {
      if (!form.zilliUsername?.trim()) return 'Ingresa tu usuario de Zilli';
      if (!form.referenceNumber.trim()) return 'Ingresa el número de referencia';
    }

    if (paymentMethod === PaymentMethod.ZELLE || paymentMethod === PaymentMethod.TARJETA_INTERNACIONAL) {
      if (!form.referenceNumber.trim()) return 'Ingresa una referencia de pago';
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
      const overlapByEnd = currentStart <= selectedEnd && currentEnd >= selectedEnd;
      const overlapContained = currentStart >= selectedStart && currentEnd <= selectedEnd;

      return overlapByStart || overlapByEnd || overlapContained;
    });
  };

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

      const paymentPayload = {
        id: paymentId,
        reservationId,
        amount: totalAmount,
        subtotal,
        serviceFee,
        paymentMethod,
        status: PaymentStatus.PENDING,
        emisorBank: form.emisorBank || null,
        phoneNumber: form.phoneNumber || null,
        referenceNumber: form.referenceNumber || null,
        zilliUsername: form.zilliUsername || null,
        paymentDetails: {
          guests,
          nights,
          nightlyPrice: Number(home.price || 0),
          methodLabel: getPaymentLabel(paymentMethod),
        },
      };

      const { error: paymentError } = await supabase.from('Payment').insert([paymentPayload]);

      if (paymentError) {
        await supabase.from('Reservation').delete().eq('id', reservationId);
        throw paymentError;
      }

      Alert.alert('Éxito', 'Reserva y pago creados correctamente en estado PENDING.', [
        {
          text: 'Ver reservas',
          onPress: () => navigation.getParent()?.navigate('Reservas'),
        },
        {
          text: 'OK',
          onPress: () => navigation.popToTop(),
        },
      ]);
    } catch (error: any) {
      console.error('Error en checkout:', error);
      Alert.alert('Error', error?.message || 'No se pudo completar el checkout');
    } finally {
      setSubmitting(false);
    }
  };

  const paymentMethods = [
    PaymentMethod.PAGO_MOVIL,
    PaymentMethod.TRANSFERENCIA_BANCARIA,
    PaymentMethod.ZELLE,
    PaymentMethod.ZILLI,
    PaymentMethod.TARJETA_INTERNACIONAL,
  ];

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
            <Text style={styles.priceLabel}>${Number(home.price || 0)} × {nights} noche{nights > 1 ? 's' : ''} × {guests} huésped{guests > 1 ? 'es' : ''}</Text>
            <Text style={styles.priceValue}>{formatMoney(subtotal)}</Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Tarifa de servicio ZERKKA</Text>
            <Text style={styles.priceValue}>{formatMoney(serviceFee)}</Text>
          </View>
          <View style={styles.totalDivider} />
          <View style={styles.priceRow}>
            <Text style={styles.totalLabel}>Total (USD)</Text>
            <Text style={styles.totalValue}>{formatMoney(totalAmount)}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Cómo quieres pagar</Text>

          {paymentMethods.map((method) => {
            const selected = paymentMethod === method;
            return (
              <View key={method}>
                <TouchableOpacity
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

                {selected && method === PaymentMethod.PAGO_MOVIL && (
                  <View style={styles.paymentFormSection}>
                    <View style={styles.paymentInfoBox}>
                      <Text style={styles.paymentInfoSubtitle}>Información del receptor</Text>
                      <Text style={styles.paymentInfoText}>Banco: 0102 - Banco de Venezuela</Text>
                      <Text style={styles.paymentInfoText}>Teléfono: 0414-1234567</Text>
                      <Text style={styles.paymentInfoText}>Cédula: V-12345678</Text>
                    </View>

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
                      placeholder="0414-0000000"
                      keyboardType="phone-pad"
                      value={form.phoneNumber}
                      onChangeText={(value) => updateField('phoneNumber', value)}
                    />

                    <Text style={styles.inputLabel}>Número de referencia</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="123456"
                      value={form.referenceNumber}
                      onChangeText={(value) => updateField('referenceNumber', value)}
                    />
                  </View>
                )}

                {selected && method === PaymentMethod.TRANSFERENCIA_BANCARIA && (
                  <View style={styles.paymentFormSection}>
                    <View style={styles.paymentInfoBox}>
                      <Text style={styles.paymentInfoSubtitle}>Datos de la cuenta receptora</Text>
                      <Text style={styles.paymentInfoText}>Banco: 0102 - Banco de Venezuela</Text>
                      <Text style={styles.paymentInfoText}>Cuenta: 0102-0000-0000-0000-0000</Text>
                      <Text style={styles.paymentInfoText}>Beneficiario: Nombre Completo</Text>
                      <Text style={styles.paymentInfoText}>Cédula: V-12345678</Text>
                    </View>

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
                      placeholder="0414-0000000"
                      keyboardType="phone-pad"
                      value={form.phoneNumber}
                      onChangeText={(value) => updateField('phoneNumber', value)}
                    />

                    <Text style={styles.inputLabel}>Número de referencia</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="123456"
                      value={form.referenceNumber}
                      onChangeText={(value) => updateField('referenceNumber', value)}
                    />
                  </View>
                )}

                {selected && method === PaymentMethod.ZILLI && (
                  <View style={styles.paymentFormSection}>
                    <View style={styles.paymentInfoBox}>
                      <Text style={styles.paymentInfoSubtitle}>Información del receptor</Text>
                      <Text style={styles.paymentInfoText}>Usuario Zilli: @usuario</Text>
                      <Text style={styles.paymentInfoText}>Email: receptor@email.com</Text>
                    </View>

                    <Text style={styles.inputLabel}>Tu usuario de Zilli</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="@tuusuario"
                      value={form.zilliUsername}
                      onChangeText={(value) => updateField('zilliUsername', value)}
                    />

                    <Text style={styles.inputLabel}>Número de referencia</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Referencia de transacción"
                      value={form.referenceNumber}
                      onChangeText={(value) => updateField('referenceNumber', value)}
                    />
                  </View>
                )}

                {selected && method === PaymentMethod.ZELLE && (
                  <View style={styles.paymentFormSection}>
                    <View style={styles.paymentInfoBox}>
                      <Text style={styles.paymentInfoSubtitle}>Información del receptor</Text>
                      <Text style={styles.paymentInfoText}>Usuario Zelle: @zelle.usuario</Text>
                      <Text style={styles.paymentInfoText}>Email: zelle@email.com</Text>
                    </View>

                    <Text style={styles.inputLabel}>Número de referencia</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Referencia de transacción"
                      value={form.referenceNumber}
                      onChangeText={(value) => updateField('referenceNumber', value)}
                    />
                  </View>
                )}

                {selected && method === PaymentMethod.TARJETA_INTERNACIONAL && (
                  <View style={styles.paymentFormSection}>
                    <View style={styles.paymentInfoBox}>
                      <Text style={styles.paymentInfoSubtitle}>Información del receptor</Text>
                      <Text style={styles.paymentInfoText}>Procesador: Stripe</Text>
                      <Text style={styles.paymentInfoText}>Moneda: USD</Text>
                    </View>

                    <Text style={styles.inputLabel}>Número de referencia</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Referencia de transacción"
                      value={form.referenceNumber}
                      onChangeText={(value) => updateField('referenceNumber', value)}
                    />
                  </View>
                )}
              </View>
            );
          })}

          <TouchableOpacity
            style={[styles.confirmButton, submitting && styles.confirmButtonDisabled]}
            onPress={onConfirmAndPay}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.confirmButtonText}>Confirmar y pagar</Text>
            )}
          </TouchableOpacity>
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
