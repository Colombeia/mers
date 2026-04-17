import React from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { PaymentStatus, ReservationStatus } from '../types';

interface ReceiverPaymentStepProps {
  reservationId: string;
  merchantPhone?: string;
  merchantBank?: string;
  merchantCedula?: string;
  totalBs: number;
  bcvRate: number;
  timeLeft: number;
  checkingStatus?: boolean;
  reservationStatus?: ReservationStatus | string | null;
  paymentStatus?: PaymentStatus | string | null;
  onRefreshStatus: () => void;
  onViewReservation: () => void;
  onRetry: () => void;
}

const formatTime = (seconds: number) => {
  const safeValue = Math.max(0, seconds);
  const minutes = Math.floor(safeValue / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (safeValue % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

const formatMerchantPhone = (value?: string) => {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');

  if (digits.length === 12 && digits.startsWith('58')) {
    return `0${digits.slice(2)}`;
  }

  if (digits.length === 10 && !digits.startsWith('0')) {
    return `0${digits}`;
  }

  return digits || value;
};

export default function ReceiverPaymentStep({
  merchantPhone,
  merchantBank,
  merchantCedula,
  totalBs,
  bcvRate,
  timeLeft,
  checkingStatus = false,
  reservationStatus,
  paymentStatus,
  onRefreshStatus,
  onViewReservation,
  onRetry,
}: ReceiverPaymentStepProps) {
  const copyValue = async (label: string, value?: string) => {
    const normalized = String(value ?? '').trim();
    if (!normalized) return;

    try {
      await Clipboard.setStringAsync(normalized);
      Alert.alert('Copiado', `${label} copiado al portapapeles.`);
    } catch (error) {
      console.warn(`No se pudo copiar ${label.toLowerCase()}:`, error);
      Alert.alert('Error', `No se pudo copiar ${label.toLowerCase()}.`);
    }
  };

  const renderCopyableDetail = (label: string, value?: string, formatter?: (raw?: string) => string) => {
    const displayValue = formatter ? formatter(value) : String(value ?? '');
    if (!displayValue) return null;

    return (
      <View style={styles.copyRow}>
        <Text style={[styles.detailLine, styles.copyText]}>
          <Text style={styles.detailKey}>{label}:</Text> {displayValue}
        </Text>
        <TouchableOpacity
          onPress={() => copyValue(label, displayValue)}
          style={styles.copyButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={`Copiar ${label.toLowerCase()}`}
        >
          <Feather name="copy" size={16} color="#1d4ed8" />
        </TouchableOpacity>
      </View>
    );
  };

  const timedOut = timeLeft <= 0;
  const isConfirmed =
    reservationStatus === ReservationStatus.CONFIRMED || paymentStatus === PaymentStatus.CONFIRMED;
  const isRejected =
    reservationStatus === ReservationStatus.CANCELLED ||
    paymentStatus === PaymentStatus.REJECTED ||
    paymentStatus === PaymentStatus.CANCELLED;

  const statusToneStyle = isConfirmed
    ? styles.statusSuccess
    : isRejected
    ? styles.statusError
    : timedOut
    ? styles.statusWarning
    : styles.statusPending;

  const statusText = isConfirmed
    ? 'Pago confirmado. Tu reserva ya fue acreditada.'
    : isRejected
    ? 'El pago fue rechazado o cancelado. Puedes intentarlo de nuevo.'
    : timedOut
    ? 'El tiempo expiró. Si ya pagaste, usa Actualizar estado para verificar la acreditación.'
    : `Tiempo para realizar el pago: ${formatTime(timeLeft)}`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Feather name="smartphone" size={18} color="#ea580c" />
        </View>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>Datos del receptor</Text>
          <Text style={styles.subtitle}>
            Realiza el pago con esta información exacta. La reserva se confirmará cuando llegue la notificación del banco.
          </Text>
        </View>
      </View>

      <View style={[styles.statusBox, statusToneStyle]}>
        <Feather
          name={isConfirmed ? 'check-circle' : isRejected || timedOut ? 'alert-triangle' : 'clock'}
          size={18}
          color={isConfirmed ? '#166534' : isRejected ? '#b91c1c' : '#b45309'}
        />
        <Text style={styles.statusText}>{statusText}</Text>
      </View>

      <View style={styles.detailsCard}>
        <Text style={styles.detailsLabel}>Ingresa estos datos en tu banco</Text>
        <Text style={styles.detailLine}><Text style={styles.detailKey}>Operación:</Text> Comercios</Text>
        {renderCopyableDetail('Documento', merchantCedula)}
        {!!merchantBank && <Text style={styles.detailLine}><Text style={styles.detailKey}>Banco:</Text> {merchantBank}</Text>}
        {renderCopyableDetail('Teléfono', merchantPhone, formatMerchantPhone)}
        <Text style={styles.detailLine}><Text style={styles.detailKey}>Concepto:</Text> zerkka</Text>

        <View style={styles.amountDivider} />
        <Text style={styles.detailLine}><Text style={styles.detailKey}>Monto a pagar:</Text> Bs {totalBs.toFixed(2)}</Text>
        <Text style={styles.detailLine}><Text style={styles.detailKey}>Tasa BCV:</Text> Bs {bcvRate.toFixed(6)} por EUR</Text>
      </View>

      <View style={styles.buttonColumn}>
        <TouchableOpacity style={styles.primaryButton} onPress={onViewReservation}>
          <Text style={styles.primaryButtonText}>Ver estado de mi reserva</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={onRefreshStatus}>
          {checkingStatus ? (
            <ActivityIndicator color="#0f172a" />
          ) : (
            <Text style={styles.secondaryButtonText}>Actualizar estado</Text>
          )}
        </TouchableOpacity>

        {(timedOut || isRejected) && (
          <TouchableOpacity style={styles.ghostButton} onPress={onRetry}>
            <Text style={styles.ghostButtonText}>Volver al pago</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#fff7ed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  statusBox: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  statusPending: {
    borderColor: '#fdba74',
    backgroundColor: '#fff7ed',
  },
  statusWarning: {
    borderColor: '#f59e0b',
    backgroundColor: '#fffbeb',
  },
  statusSuccess: {
    borderColor: '#86efac',
    backgroundColor: '#f0fdf4',
  },
  statusError: {
    borderColor: '#fca5a5',
    backgroundColor: '#fef2f2',
  },
  statusText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  detailsCard: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 12,
    padding: 14,
  },
  detailsLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: '#1d4ed8',
    marginBottom: 10,
  },
  detailLine: {
    fontSize: 15,
    color: '#0f172a',
    marginBottom: 6,
  },
  copyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  copyText: {
    flex: 1,
    marginBottom: 0,
  },
  copyButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dbeafe',
  },
  detailKey: {
    fontWeight: '700',
  },
  amountDivider: {
    borderTopWidth: 1,
    borderTopColor: '#bfdbfe',
    marginTop: 8,
    marginBottom: 10,
  },
  buttonColumn: {
    marginTop: 16,
    gap: 10,
  },
  primaryButton: {
    backgroundColor: '#ea580c',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  secondaryButtonText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '600',
  },
  ghostButton: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  ghostButtonText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});