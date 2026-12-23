export function renderReadme(
  readme: string,
  metas: readonly { id: string; status: string; title: string; subtitle: string; tags: string[]; tagline: string; bots?: boolean; players: { min: number; max: number }; minutes: { min: number; max: number }; original?: { ko: string } }[],
  hasGif: (id: string) => boolean,
): { text: string; games: number; gallery: number };
