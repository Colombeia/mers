import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Image,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { useAppMode } from '../lib/AppModeContext';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { VENEZUELAN_BANKS, getBankName } from '../constants/banks';
import { User, UserDocument, UserRole } from '../types';

interface EditProfileScreenProps {
  navigation: any;
}

function normalizePhoneNumber(value: string) {
  const trimmed = String(value || '').trim();
  const hasLeadingPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  return `${hasLeadingPlus ? '+' : ''}${digitsOnly}`.slice(0, 14);
}

function getVerificationStatusLabel(status?: string | null) {
  const normalizedStatus = String(status || '').trim().toUpperCase();
  if (normalizedStatus === 'APPROVED' || normalizedStatus === 'VERIFIED') return 'Aprobado';
  if (normalizedStatus === 'REJECTED') return 'Rechazado';
  if (normalizedStatus === 'PENDING') return 'Pendiente';
  return 'No enviado';
}

function extractStoragePathFromPublicUrl(url?: string | null) {
  const raw = String(url || '').trim();
  if (!raw) return null;
  const marker = '/storage/v1/object/public/images/';
  const markerIndex = raw.indexOf(marker);
  if (markerIndex < 0) return null;
  return decodeURIComponent(raw.slice(markerIndex + marker.length).split('?')[0]);
}

export default function EditProfileScreen({ navigation }: EditProfileScreenProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { userRole: realRole, viewMode } = useAppMode();
  const showWithdrawalFields = realRole === UserRole.HOST && viewMode === 'host';
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [cedulaOrRif, setCedulaOrRif] = useState('');
  const [withdrawalBank, setWithdrawalBank] = useState('');
  const [withdrawalAccount, setWithdrawalAccount] = useState('');
  const [showBankPicker, setShowBankPicker] = useState(false);
  const [documents, setDocuments] = useState<UserDocument | null>(null);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [uploadingDocumentSlot, setUploadingDocumentSlot] = useState<'document1Image' | 'document2Image' | null>(null);
  const [deletingDocuments, setDeletingDocuments] = useState(false);

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserDocuments = async (userId: string, userProfile?: User | null) => {
    try {
      setDocumentsLoading(true);
      const { data, error } = await supabase
        .from('UserDocument')
        .select('*')
        .eq('userId', userId)
        .maybeSingle();

      if (error) {
        console.warn('No se pudieron cargar los documentos del usuario:', error);
        const hasLegacyDocs = !!userProfile?.document1Image || !!userProfile?.document2Image;
        setDocuments(
          hasLegacyDocs
            ? {
                id: 'legacy',
                userId,
                document1Image: userProfile?.document1Image || null,
                document2Image: userProfile?.document2Image || null,
                verificationStatus: userProfile?.verificationStatus || null,
              }
            : null
        );
        return;
      }

      if (data) {
        setDocuments(data as UserDocument);
        return;
      }

      const hasLegacyDocs = !!userProfile?.document1Image || !!userProfile?.document2Image;
      setDocuments(
        hasLegacyDocs
          ? {
              id: 'legacy',
              userId,
              document1Image: userProfile?.document1Image || null,
              document2Image: userProfile?.document2Image || null,
              verificationStatus: userProfile?.verificationStatus || null,
            }
          : null
      );
    } catch (error) {
      console.warn('Error inesperado cargando documentos:', error);
      setDocuments(null);
    } finally {
      setDocumentsLoading(false);
    }
  };

  const loadUserProfile = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        const metadata = (userData.user.user_metadata as Record<string, unknown>) || {};
        const { data: userProfile } = await supabase
          .from('User')
          .select('*')
          .eq('id', userData.user.id)
          .single();

        if (userProfile) {
          setUser(userProfile);
          setFirstName(userProfile.firstName || '');
          setLastName(userProfile.lastName || '');
          setPhoneNumber(userProfile.phoneNumber || '');
        }

        setCedulaOrRif(String(metadata.cedulaOrRif || ''));
        setWithdrawalBank(String(metadata.withdrawalBank || ''));
        setWithdrawalAccount(String(metadata.withdrawalAccount || ''));
        await loadUserDocuments(userData.user.id, userProfile || null);
      }
    } catch (error) {
      console.error('Error al cargar perfil:', error);
      Alert.alert('Error', 'No se pudo cargar el perfil');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadVerificationDocument = async (slot: 'document1Image' | 'document2Image') => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para subir documentos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
    const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';

    setUploadingDocumentSlot(slot);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;

      if (!userId) {
        throw new Error('Debes iniciar sesión para cargar documentos.');
      }

      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = reject;
        reader.readAsArrayBuffer(blob);
      });

      const filePath = `verification-docs/${userId}-${slot}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, arrayBuffer, { contentType: mimeType, upsert: true });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = supabase.storage.from('images').getPublicUrl(filePath);
      const publicUrl = publicUrlData.publicUrl;

      let nextDocument: UserDocument | null = null;
      if (documents?.id && documents.id !== 'legacy') {
        const { data: updatedDocument, error: updateDocumentError } = await supabase
          .from('UserDocument')
          .update({
            [slot]: publicUrl,
            verificationStatus: 'PENDING',
          })
          .eq('id', documents.id)
          .select('*')
          .single();

        if (updateDocumentError) throw updateDocumentError;
        nextDocument = updatedDocument as UserDocument;
      } else {
        const { data: upsertedDocument, error: upsertDocumentError } = await supabase
          .from('UserDocument')
          .upsert(
            {
              userId,
              document1Image: slot === 'document1Image' ? publicUrl : documents?.document1Image || null,
              document2Image: slot === 'document2Image' ? publicUrl : documents?.document2Image || null,
              verificationStatus: 'PENDING',
            },
            { onConflict: 'userId' }
          )
          .select('*')
          .single();

        if (upsertDocumentError) throw upsertDocumentError;
        nextDocument = upsertedDocument as UserDocument;
      }

      const legacyUpdatePayload = {
        verificationStatus: 'PENDING',
        [slot]: publicUrl,
      };

      const { error: legacyUserError } = await supabase
        .from('User')
        .update(legacyUpdatePayload)
        .eq('id', userId);

      if (legacyUserError) {
        console.warn('No se pudieron sincronizar los documentos en User:', legacyUserError);
      }

      setDocuments(nextDocument);
      setUser((prev) => (prev ? { ...prev, ...legacyUpdatePayload } : prev));
      Alert.alert('Zerkka', 'Documento cargado correctamente.');
    } catch (error: any) {
      const rawMessage = String(error?.message || '');
      const normalizedMessage = rawMessage.toLowerCase();
      if (
        normalizedMessage.includes('row-level security') ||
        normalizedMessage.includes('violates row-level security') ||
        normalizedMessage.includes('permission')
      ) {
        Alert.alert(
          'Permisos de almacenamiento',
          'Aplica el script fix-storage-images-profile-rls.sql en Supabase para habilitar verification-docs y vuelve a intentar.'
        );
      } else {
        Alert.alert('Error', rawMessage || 'No se pudo cargar el documento.');
      }
    } finally {
      setUploadingDocumentSlot(null);
    }
  };

  const handleDeleteDocuments = () => {
    if (!documents?.id || !user?.id) return;

    Alert.alert('Zerkka', '¿Deseas eliminar los documentos cargados?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          setDeletingDocuments(true);
          try {
            const storagePaths = [
              extractStoragePathFromPublicUrl(documents.document1Image),
              extractStoragePathFromPublicUrl(documents.document2Image),
            ].filter(Boolean) as string[];

            if (storagePaths.length > 0) {
              const { error: removeStorageError } = await supabase.storage
                .from('images')
                .remove(storagePaths);

              if (removeStorageError) {
                console.warn('No se pudieron eliminar algunos archivos del storage:', removeStorageError);
              }
            }

            if (documents.id !== 'legacy') {
              const { error: deleteError } = await supabase
                .from('UserDocument')
                .delete()
                .eq('id', documents.id);

              if (deleteError) throw deleteError;
            }

            const { error: legacyUserError } = await supabase
              .from('User')
              .update({
                document1Image: null,
                document2Image: null,
                verificationStatus: 'NOT_SUBMITTED',
              })
              .eq('id', user.id);

            if (legacyUserError) {
              console.warn('No se pudieron limpiar los campos legacy del usuario:', legacyUserError);
            }

            setDocuments(null);
            setUser((prev) => prev ? {
              ...prev,
              document1Image: null,
              document2Image: null,
              verificationStatus: 'NOT_SUBMITTED',
            } : prev);
            Alert.alert('Zerkka', 'Documentos eliminados correctamente.');
          } catch (error: any) {
            Alert.alert('Error', String(error?.message || 'No se pudieron eliminar los documentos.'));
          } finally {
            setDeletingDocuments(false);
          }
        },
      },
    ]);
  };

  const handleSaveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Validación', 'El nombre y apellido son requeridos');
      return;
    }

    setSaving(true);
    try {
      const normalizedPhoneNumber = normalizePhoneNumber(phoneNumber);

      const { error } = await supabase
        .from('User')
        .update({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phoneNumber: normalizedPhoneNumber || null,
        })
        .eq('id', user?.id);

      if (error) {
        console.error('Error al actualizar perfil:', error);
        Alert.alert('Error', `No se pudo guardar los cambios: ${error.message}`);
        return;
      }

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          cedulaOrRif: cedulaOrRif.trim(),
          withdrawalBank: withdrawalBank.trim(),
          withdrawalAccount: withdrawalAccount.trim(),
        },
      });

      if (metadataError) {
        console.warn('Error al guardar método de retiro en metadata:', metadataError);
      }

      Alert.alert('Éxito', 'Perfil actualizado correctamente', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Hubo un problema al guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <AnimatedSplash />;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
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
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Editar Perfil</Text>
          <Text style={styles.headerSubtitle}>Hola, Panel de Edición</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Formulario */}
        <View style={styles.form}>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu nombre"
              placeholderTextColor="#cbd5e1"
              value={firstName}
              onChangeText={setFirstName}
              editable={!saving}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Apellido</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu apellido"
              placeholderTextColor="#cbd5e1"
              value={lastName}
              onChangeText={setLastName}
              editable={!saving}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Cédula o RIF</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: V-12345678 o J-12345678-9"
              placeholderTextColor="#cbd5e1"
              value={cedulaOrRif}
              onChangeText={setCedulaOrRif}
              editable={!saving}
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Teléfono</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: +584121234567"
              placeholderTextColor="#cbd5e1"
              value={phoneNumber}
              onChangeText={(value) => setPhoneNumber(normalizePhoneNumber(value))}
              keyboardType="phone-pad"
              editable={!saving}
            />
          </View>

          {showWithdrawalFields && (
            <>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Banco de retiro</Text>
                <TouchableOpacity
                  style={[styles.input, styles.selectorInput]}
                  onPress={() => setShowBankPicker(true)}
                  disabled={saving}
                >
                  <Text style={[styles.selectorText, !withdrawalBank && styles.selectorPlaceholder]}>
                    {withdrawalBank ? getBankName(withdrawalBank) : 'Selecciona un banco'}
                  </Text>
                  <Feather name="chevron-down" size={18} color="#64748b" />
                </TouchableOpacity>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Cuenta de retiro</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej: 0102-XXXX-XXXX-XXXX"
                  placeholderTextColor="#cbd5e1"
                  value={withdrawalAccount}
                  onChangeText={setWithdrawalAccount}
                  editable={!saving}
                />
              </View>
            </>
          )}

          <View style={styles.documentsSection}>
            <Text style={styles.documentsTitle}>Documentos de verificación</Text>
            <Text style={styles.documentsHint}>
              Se suben al bucket images en la carpeta verification-docs y se sincronizan con tu perfil.
            </Text>

            <View style={styles.documentButtonsRow}>
              <TouchableOpacity
                style={styles.documentButton}
                onPress={() => handleUploadVerificationDocument('document1Image')}
                disabled={saving || deletingDocuments || !!uploadingDocumentSlot}
              >
                {uploadingDocumentSlot === 'document1Image' ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Feather name="upload" size={16} color="#ffffff" />
                    <Text style={styles.documentButtonText}>Cargar documento 1</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.documentButton, styles.documentButtonSecondary]}
                onPress={() => handleUploadVerificationDocument('document2Image')}
                disabled={saving || deletingDocuments || !!uploadingDocumentSlot}
              >
                {uploadingDocumentSlot === 'document2Image' ? (
                  <ActivityIndicator size="small" color="#ea580c" />
                ) : (
                  <>
                    <Feather name="upload" size={16} color="#ea580c" />
                    <Text style={styles.documentButtonSecondaryText}>Cargar documento 2</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {documentsLoading ? (
              <ActivityIndicator size="small" color="#ea580c" style={{ marginTop: 10 }} />
            ) : documents ? (
              <View style={styles.documentCard}>
                <View style={styles.documentCardHeader}>
                  <Text style={styles.documentCardTitle}>Documentos cargados</Text>
                  <Text style={styles.documentStatus}>{getVerificationStatusLabel(documents.verificationStatus || user?.verificationStatus)}</Text>
                </View>
                <Text style={styles.documentMeta}>ID: {documents.id}</Text>

                <View style={styles.documentPreviewRow}>
                  <View style={styles.documentPreviewBox}>
                    <Text style={styles.documentPreviewLabel}>Documento 1</Text>
                    {documents.document1Image ? (
                      <Image
                        source={{ uri: getPublicImageUrl(documents.document1Image) || documents.document1Image }}
                        style={styles.documentPreviewImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.documentPreviewPlaceholder}>
                        <Feather name="file-text" size={18} color="#94a3b8" />
                      </View>
                    )}
                  </View>

                  <View style={styles.documentPreviewBox}>
                    <Text style={styles.documentPreviewLabel}>Documento 2</Text>
                    {documents.document2Image ? (
                      <Image
                        source={{ uri: getPublicImageUrl(documents.document2Image) || documents.document2Image }}
                        style={styles.documentPreviewImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.documentPreviewPlaceholder}>
                        <Feather name="file-text" size={18} color="#94a3b8" />
                      </View>
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.deleteDocumentsButton}
                  onPress={handleDeleteDocuments}
                  disabled={deletingDocuments}
                >
                  {deletingDocuments ? (
                    <ActivityIndicator size="small" color="#dc2626" />
                  ) : (
                    <>
                      <Feather name="trash-2" size={16} color="#dc2626" />
                      <Text style={styles.deleteDocumentsText}>Eliminar documentos</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {/* Botones de Acción */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => navigation.goBack()}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSaveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Feather name="check" size={20} color="#ffffff" />
                  <Text style={styles.saveButtonText}>Guardar Cambios</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={showBankPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBankPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Selecciona banco de retiro</Text>
            <ScrollView style={styles.modalList}>
              {VENEZUELAN_BANKS.map((bank) => (
                <TouchableOpacity
                  key={`${bank.code}-${bank.value}`}
                  style={styles.bankItem}
                  onPress={() => {
                    setWithdrawalBank(bank.value);
                    setShowBankPicker(false);
                  }}
                >
                  <Text style={styles.bankItemText}>{`${bank.name} (${bank.code})`}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowBankPicker(false)}>
              <Text style={styles.modalCancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  logo: {
    width: 150,
    height: 75,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1e293b',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  form: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1e293b',
    backgroundColor: '#ffffff',
  },
  selectorInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorText: {
    fontSize: 16,
    color: '#1e293b',
    flex: 1,
    marginRight: 8,
  },
  selectorPlaceholder: {
    color: '#94a3b8',
  },
  disabledInputContainer: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#f8fafc',
  },
  disabledInputText: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 30,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748b',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#ea580c',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  documentsSection: {
    marginTop: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  documentsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  documentsHint: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 12,
  },
  documentButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  documentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ea580c',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  documentButtonSecondary: {
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#fdba74',
  },
  documentButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  documentButtonSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ea580c',
  },
  documentCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  documentCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  documentCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
  },
  documentStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ea580c',
  },
  documentMeta: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 10,
  },
  documentPreviewRow: {
    flexDirection: 'row',
    gap: 10,
  },
  documentPreviewBox: {
    flex: 1,
  },
  documentPreviewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  documentPreviewImage: {
    width: '100%',
    height: 110,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  documentPreviewPlaceholder: {
    height: 110,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteDocumentsButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: '#fff1f2',
  },
  deleteDocumentsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#dc2626',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
  },
  modalList: {
    marginBottom: 12,
  },
  bankItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  bankItemText: {
    fontSize: 15,
    color: '#334155',
  },
  modalCancel: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#64748b',
  },
});
