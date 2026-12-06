import { useState } from 'react';
import { Btn, Choice, Panel, Slider, Toggle } from './components';
import { resetProgress, setScreen, updateSettings, useGame, type Quality } from '../state/store';
import { audio } from '../audio/audio';

export default function SettingsScreen() {
  const { settings, progress } = useGame();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="screen sub-screen settings-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="back" onClick={() => setScreen('menu')}>
            ‹ MENU
          </button>
          <div>
            <h1>PARAMÈTRES</h1>
            <p>Graphismes, audio et sauvegarde locale</p>
          </div>
        </div>
      </header>

      <div className="settings-layout">
        <Panel title="Graphismes">
          <Choice<Quality>
            label="Qualité de rendu"
            value={settings.quality}
            onChange={(quality) => updateSettings({ quality })}
            options={[
              { value: 'low', label: 'Faible' },
              { value: 'medium', label: 'Moyenne' },
              { value: 'high', label: 'Élevée' },
            ]}
          />
          <Toggle
            label="Flou de mouvement (post-traitement)"
            value={settings.motionBlur}
            onChange={(motionBlur) => updateSettings({ motionBlur })}
          />
          <Toggle label="Secousses de caméra" value={settings.shake} onChange={(shake) => updateSettings({ shake })} />
          <p className="hint">
            La qualité élevée active les ombres douces, le bloom et le flou de mouvement. La qualité faible réduit les ombres et les
            particules pour les machines modestes.
          </p>
        </Panel>

        <Panel title="Audio">
          <Slider
            label="Volume général"
            min={0}
            max={100}
            value={settings.volume}
            suffix=" %"
            onChange={(volume) => {
              updateSettings({ volume });
              audio.setVolume(volume);
            }}
          />
          <Toggle
            label="Musique des menus"
            value={settings.music}
            onChange={(music) => {
              updateSettings({ music });
              audio.setMusic(music);
              if (music) audio.startMusic();
              else audio.stopMusic();
            }}
          />
          <p className="hint">Le moteur, les pneus, le vent et les impacts sont synthétisés en temps réel selon le régime et la vitesse.</p>
        </Panel>

        <Panel title="Commandes">
          <table className="keys">
            <tbody>
              <tr>
                <td>Accélérer</td>
                <td>
                  <kbd>Z</kbd> <kbd>W</kbd> <kbd>↑</kbd>
                </td>
              </tr>
              <tr>
                <td>Freiner / reculer</td>
                <td>
                  <kbd>S</kbd> <kbd>↓</kbd>
                </td>
              </tr>
              <tr>
                <td>Tourner</td>
                <td>
                  <kbd>Q</kbd> <kbd>A</kbd> <kbd>D</kbd> <kbd>←</kbd> <kbd>→</kbd>
                </td>
              </tr>
              <tr>
                <td>Frein à main</td>
                <td>
                  <kbd>ESPACE</kbd>
                </td>
              </tr>
              <tr>
                <td>Nitro</td>
                <td>
                  <kbd>SHIFT</kbd>
                </td>
              </tr>
              <tr>
                <td>Caméra</td>
                <td>
                  <kbd>C</kbd>
                </td>
              </tr>
              <tr>
                <td>Réapparaître</td>
                <td>
                  <kbd>R</kbd>
                </td>
              </tr>
              <tr>
                <td>Pause</td>
                <td>
                  <kbd>ESC</kbd>
                </td>
              </tr>
            </tbody>
          </table>
          <p className="hint">Manette : stick gauche pour diriger, RT accélérer, LT freiner, A frein à main, B nitro.</p>
        </Panel>

        <Panel title="Sauvegarde">
          <div className="info-line">
            <span>Progression</span>
            <b>
              Niveau {Math.floor(Math.sqrt(progress.xp / 150)) + 1} · {progress.races} courses
            </b>
          </div>
          <div className="info-line">
            <span>Stockage</span>
            <b>localStorage du navigateur</b>
          </div>
          {!confirming ? (
            <Btn variant="danger" onClick={() => setConfirming(true)}>
              Réinitialiser la progression
            </Btn>
          ) : (
            <div className="confirm-row">
              <span>Tout effacer (crédits, voitures, records) ?</span>
              <div>
                <Btn variant="danger" onClick={() => { resetProgress(); setConfirming(false); }}>
                  Confirmer
                </Btn>
                <Btn variant="ghost" onClick={() => setConfirming(false)}>
                  Annuler
                </Btn>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
