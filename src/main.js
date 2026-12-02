import { Game } from './engine/Game.js';
import { UIController } from './ui/UIController.js';

window.addEventListener('DOMContentLoaded', () => {
  const ui = new UIController();
  const game = new Game(ui);
  ui.bind(game);
  window.__FNAF_GAME__ = game;
});
