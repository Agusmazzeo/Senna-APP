import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

export default function LoginScreen() {
  function handleLogin() {
    // Phase 2 PoC: skip auth, navigate directly to app
    router.replace('/(app)/menu');
  }

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Text style={styles.logoText}>SENNA</Text>
        <Text style={styles.tagline}>CAPTURA DE VEHÍCULOS</Text>
      </View>

      <View style={styles.form}>
        {/* Placeholder inputs — real auth in Phase 3 */}
        <View style={styles.inputPlaceholder}>
          <Text style={styles.inputPlaceholderText}>Email</Text>
        </View>
        <View style={styles.inputPlaceholder}>
          <Text style={styles.inputPlaceholderText}>Contraseña</Text>
        </View>

        <TouchableOpacity style={styles.button} onPress={handleLogin}>
          <Text style={styles.buttonText}>Ingresar</Text>
        </TouchableOpacity>

        <Text style={styles.note}>PoC — autenticación omitida</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.canvas,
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
  inputPlaceholder: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  inputPlaceholderText: {
    ...TextStyle.body,
    color: Colors.textMuted,
  },
  button: {
    backgroundColor: Colors.textPrimary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  buttonText: {
    ...TextStyle.ctaLarge,
    color: Colors.textInverse,
  },
  note: {
    ...TextStyle.caption,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
});
