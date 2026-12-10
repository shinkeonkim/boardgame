import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/go-nine-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
