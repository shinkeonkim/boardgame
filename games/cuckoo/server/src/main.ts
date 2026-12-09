import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/cuckoo-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
