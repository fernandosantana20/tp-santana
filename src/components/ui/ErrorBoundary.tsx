import React from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : 'Ocorreu um erro inesperado na interface.';
    return { hasError: true, errorMessage: message };
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.badge}>TP SANTANA</Text>
            <Text style={styles.title}>Algo deu errado</Text>
            <Text style={styles.subtitle}>
              Seus roteiros e gravações estão seguros no aparelho. Toque abaixo para
              recarregar a tela.
            </Text>
            {this.state.errorMessage ? (
              <Text style={styles.detail} numberOfLines={3}>
                {this.state.errorMessage}
              </Text>
            ) : null}
            <Pressable style={styles.button} onPress={this.handleReset}>
              <Text style={styles.buttonText}>Recarregar aplicativo</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 12,
  },
  badge: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 14,
    lineHeight: 20,
  },
  detail: {
    color: '#64748B',
    fontSize: 12,
    backgroundColor: '#020617',
    padding: 10,
    borderRadius: 10,
    overflow: 'hidden',
  },
  button: {
    marginTop: 8,
    backgroundColor: '#0EA5E9',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#020617',
    fontSize: 15,
    fontWeight: '700',
  },
});
