import { useCallback, useEffect, useState } from 'react';
import type {
  DanmakuReplayRecord,
  DanmakuRunMode,
  DanmakuSaveData,
  DifficultyId,
  Locale,
  PlayableGirlId,
  ShotTypeId,
  StageNumber,
} from './types/danmaku';
import { CHARACTER_MAP, PLAYABLE_CHARACTERS } from './data/characters';
import { I18nProvider } from './i18n/I18nContext';
import { danmakuAudio } from './systems/audio';
import {
  addSavedReplay,
  deleteSavedReplay,
  loadDanmakuSave,
  recordRunResult,
  recordStageProgress,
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
  const [runMode, setRunMode] = useState<DanmakuRunMode>('arcade');
  const [startStage, setStartStage] = useState<StageNumber>(1);
  const [activeReplay, setActiveReplay] = useState<DanmakuReplayRecord | null>(
    null,
  );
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

  // Lobby BGM Auto-Start + one-shot gesture wakeup if browser blocks autoplay
  useEffect(() => {
    if (screen !== 'title') return;
    void danmakuAudio.playBgm('title');

    let woken = false;
    const wakeTitleBgm = () => {
      if (woken) return;
      woken = true;
      window.removeEventListener('pointerdown', wakeTitleBgm, true);
      window.removeEventListener('keydown', wakeTitleBgm, true);
      danmakuAudio.unlock();
      const currentId = danmakuAudio.getCurrentBgmId();
      if (!currentId || currentId === 'title') {
        void danmakuAudio.playBgm('title');
      }
    };

    window.addEventListener('pointerdown', wakeTitleBgm, { capture: true });
    window.addEventListener('keydown', wakeTitleBgm, { capture: true });

    return () => {
      window.removeEventListener('pointerdown', wakeTitleBgm, true);
      window.removeEventListener('keydown', wakeTitleBgm, true);
    };
  }, [screen]);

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

  const handleStartArcade = useCallback(
    (config: {
      characterId: PlayableGirlId;
      shotType: ShotTypeId;
      difficulty: DifficultyId;
    }) => {
      danmakuAudio.unlock();
      setCharacterId(config.characterId);
      setShotType(config.shotType);
      setDifficulty(config.difficulty);
      setRunMode('arcade');
      setStartStage(1);
      setActiveReplay(null);
      setRunKey((k) => k + 1);
      setScreen('game');
    },
    [],
  );

  const handleStartPractice = useCallback(
    (config: {
      stage: 1 | 2 | 3 | 4 | 5;
      characterId: PlayableGirlId;
      shotType: ShotTypeId;
      difficulty: DifficultyId;
    }) => {
      danmakuAudio.unlock();
      setCharacterId(config.characterId);
      setShotType(config.shotType);
      setDifficulty(config.difficulty);
      setRunMode('practice');
      setStartStage(config.stage);
      setActiveReplay(null);
      setRunKey((k) => k + 1);
      setScreen('game');
    },
    [],
  );

  const handleStartExtra = useCallback(
    (config: {
      characterId: PlayableGirlId;
      shotType: ShotTypeId;
    }) => {
      danmakuAudio.unlock();
      setCharacterId(config.characterId);
      setShotType(config.shotType);
      setDifficulty('hard');
      setRunMode('extra');
      setStartStage(6);
      setActiveReplay(null);
      setRunKey((k) => k + 1);
      setScreen('game');
    },
    [],
  );

  const handleStartReplay = useCallback((replay: DanmakuReplayRecord) => {
    danmakuAudio.unlock();
    setCharacterId(replay.characterId);
    setShotType(replay.shotType);
    setDifficulty(replay.difficulty);
    setRunMode('replay');
    setStartStage(replay.stageStart);
    setActiveReplay(replay);
    setRunKey((k) => k + 1);
    setScreen('game');
  }, []);

  const handleRestartGame = useCallback(() => {
    danmakuAudio.unlock();
    setRunKey((k) => k + 1);
  }, []);

  const handleReturnTitle = useCallback(() => {
    danmakuAudio.unlock();
    danmakuAudio.stopBgm();
    setScreen('title');
    void danmakuAudio.playBgm('title');
  }, []);

  const handleStageProgress = useCallback(
    (reached: 1 | 2 | 3 | 4 | 5, cleared: 0 | 1 | 2 | 3 | 4 | 5) => {
      if (runMode === 'replay') return;
      setSave((prev) => recordStageProgress(prev, reached, cleared));
    },
    [runMode],
  );

  const handleSaveReplay = useCallback((replay: DanmakuReplayRecord) => {
    setSave((prev) => addSavedReplay(prev, replay));
  }, []);

  const handleDeleteReplay = useCallback((id: string) => {
    setSave((prev) => deleteSavedReplay(prev, id));
  }, []);

  const handleRunRecord = useCallback(
    (result: {
      score: number;
      cleared?: boolean;
      capturedSpells?: string[];
      isExtra?: boolean;
    }) => {
      if (runMode !== 'arcade' && runMode !== 'extra') return;
      setSave((prev) =>
        recordRunResult(prev, {
          difficulty,
          score: result.score,
          cleared: result.cleared,
          capturedSpells: result.capturedSpells,
          isExtra: runMode === 'extra' || result.isExtra,
        }),
      );
    },
    [difficulty, runMode],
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
          cloudModalOpen={cloudModalOpen}
          onSelectDifficulty={setDifficulty}
          onSelectCharacter={setCharacterId}
          onSelectShotType={setShotType}
          onUpdateSettings={updateSettings}
          onOpenCloudModal={() => setCloudModalOpen(true)}
          onStartArcade={handleStartArcade}
          onStartExtra={handleStartExtra}
          onStartPractice={handleStartPractice}
          onStartReplay={handleStartReplay}
          onDeleteReplay={handleDeleteReplay}
          onUiClick={handleUiClick}
        />
      ) : (
        <GameScreen
          key={runKey}
          character={selectedCharacter}
          shotType={shotType}
          difficulty={difficulty}
          mode={runMode}
          startStage={startStage}
          replay={activeReplay}
          hiScore={save.hiScores[difficulty] ?? 0}
          settings={save.settings}
          onUpdateSettings={updateSettings}
          onRecordRun={handleRunRecord}
          onStageProgress={handleStageProgress}
          onSaveReplay={handleSaveReplay}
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
