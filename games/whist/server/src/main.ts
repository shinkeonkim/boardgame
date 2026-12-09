import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/whist-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
