// Shared state bridge: game.js owns the game's state and exposes it here as
// getters/setters, so the split-out modules (entities, effects, boss...) can
// read and update it without circular imports.
import { GAME_H } from './config.js';
export const G = {};
// play-field px (top-left origin, y down) -> world units
export const wx = (px) => px - G.SCREEN_WIDTH / 2;
export const wy = (py) => GAME_H / 2 - py;
