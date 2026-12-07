import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/dot-boxes-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
