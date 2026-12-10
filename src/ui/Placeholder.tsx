import { StyleSheet, Text, View } from 'react-native';

type Props = { title: string; message: string };

export function Placeholder({ title, message }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 8 },
  message: { fontSize: 15, opacity: 0.7, textAlign: 'center' },
});
