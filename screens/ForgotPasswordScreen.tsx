import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { appFetch } from '../lib/supabase';

export default function ForgotPasswordScreen({ navigation, route }: any) {
  const initialEmail = useMemo(() => String(route?.params?.email || '').trim(), [route?.params?.email]);
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);

  const getApiBaseUrl = () => {
    const constantsAny = Constants as any;
    const manifestExtra =
      constantsAny?.expoConfig?.extra ||
      constantsAny?.manifest?.extra ||
      constantsAny?.manifest2?.extra ||
      constantsAny?.manifest2?.expoClient?.extra ||
      {};

    const appJsonExtra = (() => {
      try {
        return require('../app.json')?.expo?.extra || {};
      } catch {
        return {};
      }
    })();

    const rawBase =
      process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      process.env.EXPO_PUBLIC_API_URL?.trim() ||
      manifestExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      manifestExtra?.EXPO_PUBLIC_API_URL?.trim() ||
      appJsonExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      appJsonExtra?.EXPO_PUBLIC_API_URL?.trim() ||
      'https://zerkka.online';

    return rawBase.replace(/\/+$/, '');
  };

  const requestForgotPassword = async (normalizedEmail: string) => {
    const apiBase = getApiBaseUrl();
    const endpointCandidates = [
      `${apiBase}/api/auth/forgot-password`,
      `${apiBase}/auth/forgot-password`,
    ];

    let lastErrorMessage = 'No se pudo enviar el enlace de recuperación.';

    for (const endpoint of endpointCandidates) {
      try {
        const response = await appFetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ email: normalizedEmail }),
        });

        if (response.ok) {
          return;
        }

        const rawText = await response.text();
        const payload = (() => {
          try {
            return JSON.parse(rawText);
          } catch {
            return null;
          }
        })();

        const messageFromPayload =
          typeof payload?.message === 'string'
            ? payload.message
            : typeof payload?.error === 'string'
            ? payload.error
            : '';

        lastErrorMessage =
          messageFromPayload || rawText || `Error HTTP ${response.status} al enviar recuperación.`;

        if (response.status !== 404) {
          throw new Error(lastErrorMessage);
        }
      } catch (error: any) {
        if (String(error?.message || '').trim()) {
          lastErrorMessage = String(error.message);
        }
      }
    }

    throw new Error(lastErrorMessage);
  };

  const handleSendReset = async () => {
    const normalizedEmail = email.trim();

    if (!normalizedEmail) {
      Alert.alert('Email requerido', 'Ingresa tu email para enviar el enlace de recuperación.');
      return;
    }

    setLoading(true);
    try {
      await requestForgotPassword(normalizedEmail);

      Alert.alert(
        'Correo enviado',
        'Te enviamos un enlace de recuperación. Revisa bandeja principal, spam o promociones.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'No se pudo enviar el enlace de recuperación.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={22} color="#475569" />
          <Text style={styles.backText}>Volver al login</Text>
        </TouchableOpacity>

        <View style={styles.card}>
          <Text style={styles.title}>Recuperar contraseña</Text>
          <Text style={styles.subtitle}>
            Ingresa tu email y te enviaremos un enlace seguro para restablecer tu contraseña.
          </Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="tu@email.com"
            placeholderTextColor="#94a3b8"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />

          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.buttonDisabled]}
            onPress={handleSendReset}
            disabled={loading}
          >
            <Text style={styles.primaryButtonText}>
              {loading ? 'Enviando...' : 'Enviar enlace de recuperación'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.goBack()}>
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.tipCard}>
          <View style={styles.tipHeader}>
            <Feather name="mail" size={16} color="#ea580c" />
            <Text style={styles.tipTitle}>Tip rápido</Text>
          </View>
          <Text style={styles.tipText}>
            Si no ves el correo en unos minutos, revisa spam/promociones y confirma que escribiste bien tu email.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 28,
    paddingBottom: 28,
    gap: 18,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backText: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: '#475569',
    marginBottom: 22,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f2937',
    marginBottom: 18,
    backgroundColor: '#ffffff',
  },
  primaryButton: {
    backgroundColor: '#6b7280',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  secondaryButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  tipCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  tipTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  tipText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#374151',
  },
});
