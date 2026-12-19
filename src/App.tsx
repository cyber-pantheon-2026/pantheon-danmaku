import { useCallback, useEffect, useState } from 'react';
import type {
  DanmakuSaveData,
  DifficultyId,
  Locale,
  PlayableGirlId,
  ShotTypeId,
} from './types/danmaku';
import { CHARACTER_MAP, PLAYABLE_CHARACTERS } from './data/characters';
import { I18nProvider } from './i18n/I18nContext';
import { danmakuAudio } from './systems/audio';
import {
  loadDanmakuSave,
  recordRunResult,
  saveDanmakuSave,
} from './systems/save';
import { TitleMenu } from './components/TitleMenu';
import { GameScreen } from './components/GameScreen';
import { CloudSaveModal } from './components/CloudSaveModal';

export default function App() {
  const [save, setSave] = useState<DanmakuSaveData>(() => loadDanmakuSave());
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal');
  const [characterId, setCharacterId] = useState<PlayableGirlId>('gemini');
  const [shotType, setShotType] = useState<ShotTypeId>('A');
  const [runKey, setRunKey] = useState<number>(1);

  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  // Sync persisted audio settings into Web Audio engine
  useEffect(() => {
    danmakuAudio.setMuted(save.settings.muted);
    danmakuAudio.setVolume(save.settings.volume);
    danmakuAudio.setBgmMuted(save.settings.bgmMuted);
    danmakuAudio.setBgmVolume(save.settings.bgmVolume);
  }, [
    save.settings.muted,
    save.settings.volume,
    save.settings.bgmMuted,
    save.settings.bgmVolume,
  ]);

  const updateSettings = useCallback(
    (patch: Partial<DanmakuSaveData['settings']>) => {
      setSave((prev) =>
        saveDanmakuSave({
          ...prev,
          updatedAt: Date.now(),
          settings: {
            ...prev.settings,
            ...patch,
          },
        }),
      );
    },
    [],
  );

  const handleUpdateSave = useCallback((nextSave: DanmakuSaveData) => {
    setSave(saveDanmakuSave(nextSave));
  }, []);

  const handleLocaleChange = useCallback(
    (locale: Locale) => {
      updateSettings({ locale });
    },
    [updateSettings],
  );

  const handleUiClick = useCallback(() => {
    danmakuAudio.unlock();
    danmakuAudio.playUiClick();
  }, []);

  const handleStartGame = useCallback(() => {
    danmakuAudio.unlock();
    setRunKey((k) => k + 1);
    setScreen('game');
  }, []);

  const handleRestartGame = useCallback(() => {
    danmakuAudio.unlock();
    setRunKey((k) => k + 1);
  }, []);

  const handleReturnTitle = useCallback(() => {
    danmakuAudio.stopBgm();
    setScreen('title');
  }, []);

  const handleRunRecord = useCallback(
    (result: {
      score: number;
      cleared?: boolean;
      capturedSpells?: string[];
    }) => {
      setSave((prev) =>
        recordRunResult(prev, {
          difficulty,
          score: result.score,
          cleared: result.cleared,
          capturedSpells: result.capturedSpells,
        }),
      );
    },
    [difficulty],
  );

  const selectedCharacter = CHARACTER_MAP[characterId] ?? PLAYABLE_CHARACTERS[0];

  return (
    <I18nProvider
      locale={save.settings.locale}
      onLocaleChange={handleLocaleChange}
    >
      {screen === 'title' ? (
        <TitleMenu
          characters={PLAYABLE_CHARACTERS}
          save={save}
          difficulty={difficulty}
          characterId={characterId}
          shotType={shotType}
          cloudConnected={Boolean(accessToken)}
          onSelectDifficulty={setDifficulty}
          onSelectCharacter={setCharacterId}
          onSelectShotType={setShotType}
          onToggleAutoFire={() =>
            updateSettings({ autoFire: !save.settings.autoFire })
          }
          onToggleSfxMute={() =>
            updateSettings({ muted: !save.settings.muted })
          }
          onToggleBgmMute={() =>
            updateSettings({ bgmMuted: !save.settings.bgmMuted })
          }
          onOpenCloudModal={() => setCloudModalOpen(true)}
          onStartGame={handleStartGame}
          onUiClick={handleUiClick}
        />
      ) : (
        <GameScreen
          key={runKey}
          character={selectedCharacter}
          shotType={shotType}
          difficulty={difficulty}
          hiScore={save.hiScores[difficulty] ?? 0}
          settings={save.settings}
          onUpdateSettings={updateSettings}
          onRecordRun={handleRunRecord}
          onRestart={handleRestartGame}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {cloudModalOpen && (
        <CloudSaveModal
          save={save}
          accessToken={accessToken}
          lastSyncedAt={lastSyncedAt}
          onAccessTokenChange={setAccessToken}
          onSyncedAt={setLastSyncedAt}
          onUpdateSave={handleUpdateSave}
          onClose={() => setCloudModalOpen(false)}
        />
      )}
    </I18nProvider>
  );
}
