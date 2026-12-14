import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { router } from 'expo-router';

import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { useAuthStore, LoginError } from '@store/authStore';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useAuthStore((s) => s.login);
  const token = useAuthStore((s) => s.token);

  // Auto-redirect if already authenticated
  useEffect(() => {
    if (token) {
      router.replace('/(app)/menu');
    }
  }, [token]);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Ingresá tu email y contraseña');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace('/(app)/menu');
    } catch (err) {
      if (err instanceof LoginError) {
        setError(err.message);
      } else {
        setError('Ocurrió un error inesperado');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoContainer}>
          <Text style={styles.logoText}>SENNA</Text>
          <Text style={styles.tagline}>CAPTURA DE VEHÍCULOS</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={Colors.textMuted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
            editable={!loading}
          />
          <TextInput
            style={styles.input}
            placeholder="Contraseña"
            placeholderTextColor={Colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
            editable={!loading}
          />

          {error != null && (
            <Text style={styles.errorText}>{error}</Text>
          )}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            activeOpacity={0.8}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.textInverse} size="small" />
            ) : (
              <Text style={styles.buttonText}>Ingresar</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingVertical: Spacing['5xl'],
    paddingHorizontal: Spacing['2xl'],
  },
  logoContainer: { alignItems: 'center', marginTop: Spacing['3xl'] },
  logoText: {
    ...TextStyle.displayLogo,
    color: Colors.textPrimary,
    fontSize: 40,
    letterSpacing: 12,
  },
  tagline: {
    ...TextStyle.tagline,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
  },
  form: { gap: Spacing.base },
  input: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    ...TextStyle.body,
    color: Colors.textPrimary,
    ...Shadow.sm,
  },
  errorText: {
    ...TextStyle.bodySmall,
    color: Colors.danger,
    textAlign: 'center',
    marginTop: -Spacing.xs,
  },
  button: {
    backgroundColor: Colors.textPrimary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    ...TextStyle.ctaLarge,
    color: Colors.textInverse,
  },
});
