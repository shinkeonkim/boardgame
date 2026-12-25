import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/bug-run-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
