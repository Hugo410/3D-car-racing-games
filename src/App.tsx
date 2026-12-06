import { useEffect } from 'react';
import { useGame } from './state/store';
import { audio } from './audio/audio';
import MainMenu from './ui/MainMenu';
import Garage from './ui/Garage';
import QuickRace from './ui/QuickRace';
import Career from './ui/Career';
import SettingsScreen from './ui/SettingsScreen';
import RaceScreen from './ui/RaceScreen';
import Results from './ui/Results';

export default function App() {
  const state = useGame();
  const { screen, settings } = state;

  useEffect(() => {
    const boot = () => {
      audio.ensure();
      audio.setVolume(settings.volume);
      audio.setMusic(settings.music);
      if (screen !== 'race' && screen !== 'results' && settings.music) audio.startMusic();
    };
    window.addEventListener('pointerdown', boot, { once: true });
    return () => window.removeEventListener('pointerdown', boot);
  }, [settings.volume, settings.music, screen]);

  useEffect(() => {
    audio.setVolume(settings.volume);
    audio.setMusic(settings.music);
    if (screen === 'race') audio.stopMusic();
    else if (settings.music) audio.startMusic();
    else audio.stopMusic();
  }, [screen, settings.volume, settings.music]);

  return (
    <div className="app">
      {screen === 'menu' && <MainMenu />}
      {screen === 'garage' && <Garage />}
      {screen === 'quickrace' && <QuickRace />}
      {screen === 'career' && <Career />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'race' && <RaceScreen />}
      {screen === 'results' && <Results />}
    </div>
  );
}
