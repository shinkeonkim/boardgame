import { createGameServer } from '@bg/server';
import { EXTRA_EMOTES, game } from '@bg/oh-hell-engine';

createGameServer({ game, extraEmotes: EXTRA_EMOTES });
