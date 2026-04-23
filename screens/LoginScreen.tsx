import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { checkSupabaseConnectivity, supabase } from '../lib/supabase';
import { createUserSession } from '../lib/sessions';
import { getTwoFactorStatus, sendTwoFactorCode } from '../lib/twoFactor';
import { authCallbacks } from '../lib/authCallbacks';

export default function LoginScreen({ navigation, route }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    // Si se recibe el parámetro isLogin desde la navegación
    if (route?.params?.isLogin !== undefined) {
      setIsLogin(route.params.isLogin);
    }
  }, [route?.params?.isLogin]);

  const getFriendlyAuthError = (error: any): string => {
    const rawMessage = String(error?.message || '').trim();

    if (rawMessage.includes('Network request failed')) {
      return 'No se pudo conectar con el servidor de autenticacion. Verifica internet en el emulador y vuelve a intentar.';
    }

    if (rawMessage.includes('Invalid login credentials')) {
      return 'Correo o contrasena incorrectos.';
    }

    if (rawMessage.includes('Email not confirmed')) {
      return 'Tu correo aun no esta confirmado.';
    }

    return rawMessage || 'Ocurrio un error';
  };

  const handleAuth = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Por favor completa todos los campos');
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const connectivity = await checkSupabaseConnectivity();
        if (!connectivity.ok) {
          console.warn('Supabase connectivity check failed:', connectivity);
          if (connectivity.error === 'missing_config') {
            throw new Error('Falta configuracion de Supabase en la app.');
          }
          throw new Error('Network request failed');
        }

        // Iniciar sesión
        let signInError: any = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
          const { error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

          signInError = error;
          if (!signInError) {
            break;
          }

          const isNetworkError = String(signInError?.message || '').includes(
            'Network request failed'
          );
          if (!isNetworkError || attempt === 2) {
            break;
          }
        }

        if (signInError) throw signInError;

        // Verificar si el usuario tiene 2FA activo
        const twoFactorStatus = await getTwoFactorStatus();
        if (twoFactorStatus.enabled) {
          // Enviar código por email y navegar a la pantalla de verificación
          const sendResult = await sendTwoFactorCode();
          if (!sendResult.ok) {
            Alert.alert('Error', sendResult.error || 'No se pudo enviar el código de verificación');
            // Cerrar sesión para no dejar estado inconsistente
            await supabase.auth.signOut();
            return;
          }
          // Registrar sesión y navegar a verificación 2FA
          await createUserSession().catch(() => {});
          navigation.navigate('TwoFactorVerify');
          return;
        }

        // Registrar sesión en BD después de login exitoso (sin 2FA)
        const sessionCreated = await createUserSession();
        if (!sessionCreated) {
          console.warn('⚠️ Session registration failed, but login succeeded');
        }
        // No necesitamos navegar, App.tsx detectará el cambio automáticamente
      } else {
        // El registro principal se realiza en RegisterScreen para usar el endpoint backend seguro.
        navigation.navigate('Register');
        return;
      }
    } catch (error: any) {
      console.warn('Login error details:', {
        name: error?.name,
        message: error?.message,
        status: error?.status,
      });
      Alert.alert('Error', getFriendlyAuthError(error));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    navigation.navigate('ForgotPassword', { email: email.trim() });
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
        <View style={styles.header}>
          <Text style={styles.subtitle}>
            {isLogin ? 'Inicia sesión' : 'Crea tu cuenta'}
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="tu@email.com"
              placeholderTextColor="#94a3b8"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.passwordInputWrapper}>
              <TextInput
                style={styles.passwordInput}
                placeholder="••••••••"
                placeholderTextColor="#94a3b8"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="password"
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Feather
                  name={showPassword ? 'eye' : 'eye-off'}
                  size={20}
                  color="#64748b"
                />
              </TouchableOpacity>
            </View>

            {isLogin ? (
              <TouchableOpacity
                style={styles.forgotPasswordButton}
                onPress={handleForgotPassword}
                disabled={loading}
              >
                <Text style={styles.forgotPasswordText}>¿Olvidaste tu contraseña?</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleAuth}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading
                ? 'Cargando...'
                : isLogin
                ? 'Iniciar Sesión'
                : 'Registrarse'}
            </Text>
          </TouchableOpacity>

          <View style={styles.switchContainer}>
            <Text style={styles.switchText}>
              {isLogin ? '¿No tienes cuenta?' : '¿Ya tienes cuenta?'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (isLogin) {
                  navigation.navigate('Register');
                  return;
                }
                setIsLogin(true);
              }}
            >
              <Text style={styles.switchLink}>
                {isLogin ? 'Regístrate' : 'Inicia sesión'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 150,
    height: 75,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  subtitle: {
    fontSize: 18,
    color: '#64748b',
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1e293b',
  },
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
  },
  passwordInput: {
    flex: 1,
    padding: 16,
    fontSize: 16,
    color: '#1e293b',
  },
  eyeButton: {
    paddingHorizontal: 12,
  },
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginTop: 10,
  },
  forgotPasswordText: {
    fontSize: 13,
    color: '#ea580c',
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#ea580c',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#ea580c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 4,
  },
  switchText: {
    fontSize: 14,
    color: '#64748b',
  },
  switchLink: {
    fontSize: 14,
    color: '#ea580c',
    fontWeight: '600',
  },
});
