import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { AppSettings } from '../../domain/types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const SCANNER_BEEP_ASSET = require('../../../assets/sounds/scanner-beep.mp3');

let beepPlayer: AudioPlayer | null = null;
let audioModeConfigured = false;

async function ensureBeepPlayer(): Promise<AudioPlayer | null> {
  try {
    if (!audioModeConfigured && Platform.OS !== 'web') {
      audioModeConfigured = true;
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      });
    }
    if (!beepPlayer) {
      beepPlayer = createAudioPlayer(SCANNER_BEEP_ASSET);
      beepPlayer.volume = 1.0;
    }
    return beepPlayer;
  } catch {
    return null;
  }
}

export async function preloadScanBeep(): Promise<void> {
  await ensureBeepPlayer();
}

export async function triggerScanFeedback(
  settings: Pick<AppSettings, 'scanHapticsEnabled' | 'scanSoundEnabled'>,
): Promise<void> {
  if (settings.scanHapticsEnabled && Platform.OS !== 'web') {
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Haptics unavailable on device
    }
  }

  if (settings.scanSoundEnabled) {
    try {
      const player = await ensureBeepPlayer();
      if (player) {
        await player.seekTo(0);
        player.play();
      }
    } catch {
      // Ignore audio playback errors if blocked by browser autoplay policy or device state
    }
  }
}
