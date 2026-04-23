import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { verifyTwoFactorCode, sendTwoFactorCode } from '../lib/twoFactor';
import { authCallbacks } from '../lib/authCallbacks';

interface TwoFactorVerifyScreenProps {
  navigation?: any;
}

export default function TwoFactorVerifyScreen({ navigation }: TwoFactorVerifyScreenProps) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleVerify = async () => {
    if (code.trim().length !== 6) {
      Alert.alert('Error', 'Ingresa el código de 6 dígitos que recibiste por email.');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyTwoFactorCode(code.trim());

      if (!result.ok) {
        Alert.alert('Código incorrecto', result.error || 'El código es incorrecto o ya expiró.');
        setCode('');
        return;
      }

      // Verificación exitosa: notificar a App.tsx para completar el login
      if (authCallbacks.onTwoFactorVerified) {
        authCallbacks.onTwoFactorVerified();
      }
    } catch {
      Alert.alert('Error', 'No se pudo verificar el código. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const result = await sendTwoFactorCode();
      if (result.ok) {
        Alert.alert('Código reenviado', 'Revisa tu correo electrónico.');
        setCode('');
      } else {
        Alert.alert('Error', result.error || 'No se pudo reenviar el código.');
      }
    } finally {
      setResending(false);
    }
  };

  const handleCancel = async () => {
    // Cancelar: cerrar sesión y volver al login
    await supabase.auth.signOut();
    navigation?.navigate('Login');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Icono y título */}
        <View style={styles.iconContainer}>
          <View style={styles.shieldBadge}>
            <Feather name="mail" size={32} color="#ea580c" />
          </View>
        </View>

        <Text style={styles.title}>Verificación de seguridad</Text>
        <Text style={styles.subtitle}>
          Hemos enviado un código de 6 dígitos a tu correo electrónico.{'\n'}
          Ingrésalo para completar el inicio de sesión.
        </Text>

        {/* Input del código */}
        <View style={styles.inputContainer}>
          <TextInput
            ref={inputRef}
            style={styles.codeInput}
            value={code}
            onChangeText={(text) => setCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="000000"
            placeholderTextColor="#cbd5e1"
            autoFocus
            textAlign="center"
          />
        </View>

        {/* Botón verificar */}
        <TouchableOpacity
          style={[styles.verifyButton, (loading || code.length !== 6) && styles.verifyButtonDisabled]}
          onPress={handleVerify}
          disabled={loading || code.length !== 6}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.verifyButtonText}>Verificar código</Text>
          )}
        </TouchableOpacity>

        {/* Reenviar código */}
        <TouchableOpacity
          style={styles.resendButton}
          onPress={handleResend}
          disabled={resending}
        >
          {resending ? (
            <ActivityIndicator size="small" color="#ea580c" />
          ) : (
            <Text style={styles.resendText}>No recibí el código — Reenviar</Text>
          )}
        </TouchableOpacity>

        {/* Cancelar */}
        <TouchableOpacity style={styles.cancelButton} onPress={handleCancel}>
          <Feather name="arrow-left" size={16} color="#64748b" />
          <Text style={styles.cancelText}>Volver al inicio de sesión</Text>
        </TouchableOpacity>

        {/* Nota de expiración */}
        <View style={styles.noteContainer}>
          <Feather name="clock" size={14} color="#94a3b8" />
          <Text style={styles.noteText}>El código expira en 5 minutos</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  logoContainer: {
    marginBottom: 24,
  },
  logo: {
    width: 120,
    height: 48,
  },
  iconContainer: {
    marginBottom: 20,
  },
  shieldBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#fff7ed',
    borderWidth: 2,
    borderColor: '#fed7aa',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  inputContainer: {
    width: '100%',
    marginBottom: 24,
  },
  codeInput: {
    width: '100%',
    height: 64,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    fontSize: 32,
    fontWeight: '700',
    color: '#1e293b',
    letterSpacing: 12,
    paddingHorizontal: 16,
  },
  verifyButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#ea580c',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  verifyButtonDisabled: {
    backgroundColor: '#fed7aa',
  },
  verifyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  resendButton: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  resendText: {
    fontSize: 14,
    color: '#ea580c',
    fontWeight: '600',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    gap: 6,
  },
  cancelText: {
    fontSize: 14,
    color: '#64748b',
  },
  noteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
    gap: 6,
  },
  noteText: {
    fontSize: 12,
    color: '#94a3b8',
  },
});
