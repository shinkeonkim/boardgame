import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/archive-clues-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
