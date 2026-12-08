import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/twenty-nine-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
