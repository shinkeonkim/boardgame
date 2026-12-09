import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/sevens-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
