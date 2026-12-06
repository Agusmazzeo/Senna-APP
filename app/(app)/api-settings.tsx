import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useApiConfigStore } from '@store/apiConfigStore';

export default function ApiSettingsScreen() {
  const router = useRouter();
  const { sennaApiUrl, catalogApiUrl, setSennaApiUrl, setCatalogApiUrl, resetToDefaults } =
    useApiConfigStore();

  const [localSennaUrl, setLocalSennaUrl] = useState(sennaApiUrl);
  const [localCatalogUrl, setLocalCatalogUrl] = useState(catalogApiUrl);

  const hasChanges = localSennaUrl !== sennaApiUrl || localCatalogUrl !== catalogApiUrl;

  function handleSave() {
    const trimmedSenna = localSennaUrl.trim();
    const trimmedCatalog = localCatalogUrl.trim();
    if (!trimmedSenna || !trimmedCatalog) {
      Alert.alert('Error', 'Both URLs are required.');
      return;
    }
    setSennaApiUrl(trimmedSenna);
    setCatalogApiUrl(trimmedCatalog);
    Alert.alert('Saved', 'API endpoints updated.');
  }

  function handleReset() {
    Alert.alert('Reset to Defaults', 'Restore default local development URLs?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          resetToDefaults();
          const defaults = useApiConfigStore.getState();
          setLocalSennaUrl(defaults.sennaApiUrl);
          setLocalCatalogUrl(defaults.catalogApiUrl);
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.title}>API Settings</Text>
          <View style={{ width: 60 }} />
        </View>

        <Text style={styles.label}>Senna API Base URL</Text>
        <TextInput
          style={styles.input}
          value={localSennaUrl}
          onChangeText={setLocalSennaUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://localhost:8080"
          placeholderTextColor="#999"
        />

        <Text style={styles.label}>Catalog GraphQL URL</Text>
        <TextInput
          style={styles.input}
          value={localCatalogUrl}
          onChangeText={setLocalCatalogUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://localhost:8000/graphql"
          placeholderTextColor="#999"
        />

        <Pressable
          style={[styles.btn, styles.saveBtn, !hasChanges && styles.btnDisabled]}
          onPress={handleSave}
          disabled={!hasChanges}
        >
          <Text style={styles.btnText}>Save</Text>
        </Pressable>

        <Pressable style={[styles.btn, styles.resetBtn]} onPress={handleReset}>
          <Text style={[styles.btnText, styles.resetBtnText]}>Reset to Defaults</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  scroll: { padding: 20 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backText: { color: '#007AFF', fontSize: 16, width: 60 },
  title: { fontSize: 18, fontWeight: '700', color: '#111' },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 13,
    color: '#111',
    backgroundColor: '#f9f9f9',
    marginBottom: 20,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  btn: { borderRadius: 8, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  saveBtn: { backgroundColor: '#007AFF' },
  resetBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#FF3B30' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  resetBtnText: { color: '#FF3B30' },
});
