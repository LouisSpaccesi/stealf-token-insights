import AsyncStorage from '@react-native-async-storage/async-storage';

/** The last recap week this device opened on its own, per wallet: Monday's auto-open happens once. */
const key = (wallet: string) => `INSIGHTS_RECAP_SHOWN_V1:${wallet}`;

export async function loadRecapShown(wallet: string): Promise<string | null> {
  return AsyncStorage.getItem(key(wallet)).catch(() => null);
}

export async function rememberRecapShown(
  wallet: string,
  weekStart: string,
): Promise<void> {
  await AsyncStorage.setItem(key(wallet), weekStart).catch(() => undefined);
}
