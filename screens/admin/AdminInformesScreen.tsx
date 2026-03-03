import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const AdminInformesScreen = () => {
  const [reports] = React.useState([
    { id: '1', titulo: 'Informe de Usuarios', tipo: 'usuarios', fecha: '2024-03-01', descarga: 'PDF' },
    { id: '2', titulo: 'Informe de Ingresos', tipo: 'ingresos', fecha: '2024-02-28', descarga: 'Excel' },
    { id: '3', titulo: 'Informe de Reservas', tipo: 'reservas', fecha: '2024-02-27', descarga: 'PDF' },
    { id: '4', titulo: 'Informe General', tipo: 'general', fecha: '2024-02-25', descarga: 'Excel' },
  ]);

  const handleGenerarReporte = (tipo: string) => {
    Alert.alert('Generando Reporte', `Reporte de ${tipo} en progreso...`, [
      { text: 'OK', onPress: () => Alert.alert('✓', 'Reporte generado correctamente') }
    ]);
  };

  const handleDescargar = (id: string) => {
    Alert.alert('Descargando', 'El archivo se está descargando...');
  };

  const ReportButton = ({ icon, label, onPress }: any) => (
    <TouchableOpacity style={styles.reportButton} onPress={onPress}>
      <View style={[styles.reportIcon, { backgroundColor: '#8b5cf620' }]}>
        <Feather name={icon} size={24} color="#8b5cf6" />
      </View>
      <Text style={styles.reportButtonText}>{label}</Text>
      <Feather name="arrow-right" size={18} color="#cbd5e1" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Informes</Text>
        <Text style={styles.subtitle}>Reportes y análisis de datos</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Generar Nuevos Reportes</Text>

        <ReportButton
          icon="users"
          label="Reporte de Usuarios"
          onPress={() => handleGenerarReporte('Usuarios')}
        />
        <ReportButton
          icon="bar-chart-2"
          label="Reporte de Ingresos"
          onPress={() => handleGenerarReporte('Ingresos')}
        />
        <ReportButton
          icon="calendar"
          label="Reporte de Reservas"
          onPress={() => handleGenerarReporte('Reservas')}
        />
        <ReportButton
          icon="file-text"
          label="Reporte General"
          onPress={() => handleGenerarReporte('General')}
        />

        <Text style={[styles.sectionTitle, { marginTop: 28 }]}>Reportes Anteriores</Text>

        {reports.map((report) => (
          <View key={report.id} style={styles.reportCard}>
            <View style={[styles.reportIconBox, { backgroundColor: '#8b5cf620' }]}>
              <Feather name="file-text" size={24} color="#8b5cf6" />
            </View>
            <View style={styles.reportInfo}>
              <Text style={styles.reportTitle}>{report.titulo}</Text>
              <Text style={styles.reportDate}>{report.fecha}</Text>
            </View>
            <View style={styles.reportActions}>
              <View style={styles.formatTag}>
                <Text style={styles.formatText}>{report.descarga}</Text>
              </View>
              <TouchableOpacity style={styles.downloadBtn} onPress={() => handleDescargar(report.id)}>
                <Feather name="download" size={18} color="#3b82f6" />
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <View style={styles.statsBox}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Reportes Generados</Text>
            <Text style={styles.statValue}>24</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Últimas 30 días</Text>
            <Text style={styles.statValue}>8</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total Descargas</Text>
            <Text style={styles.statValue}>156</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
  },
  reportButton: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reportIcon: {
    width: 50,
    height: 50,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportButtonText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  reportCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reportIconBox: {
    width: 50,
    height: 50,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportInfo: {
    flex: 1,
  },
  reportTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 2,
  },
  reportDate: {
    fontSize: 12,
    color: '#94a3b8',
  },
  reportActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  formatTag: {
    backgroundColor: '#f0f4ff',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  formatText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3b82f6',
  },
  downloadBtn: {
    padding: 8,
  },
  statsBox: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 16,
    marginTop: 20,
    marginBottom: 30,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#8b5cf6',
  },
});

export default AdminInformesScreen;
