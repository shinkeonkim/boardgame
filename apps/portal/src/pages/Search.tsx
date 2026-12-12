import { useMemo, useState } from 'react';
import { GameQuery, TAG_LABELS, searchGames } from '@bg/core';
import { SegmentedControl, Icon } from '@bg/ui';
import { GAMES } from '../catalog';
import { GameCard } from '../GameCard';
import { navigate } from '../router';

type Sort = NonNullable<GameQuery['sort']>;

/** 특징 태그 묶음: 「종류」는 늘 보이고, 나머지는 「특징 더 보기」로 펼친다 */
const TAG_GROUPS: { title: string; tags: string[] }[] = [
  { title: '종류', tags: ['card', 'dice', 'abstract', 'tile-placement', 'word', 'drawing', 'number'] },
  { title: '함께하는 방식', tags: ['cooperative', 'teams', 'two-player', 'big-group', 'party', 'bot-friendly'] },
  { title: '재미 요소', tags: ['bluffing', 'deduction', 'trick-taking', 'set-collection', 'drafting', 'hand-management', 'push-your-luck', 'area-control', 'spatial', 'pattern', 'engine-building', 'memory', 'grid-movement'] },
  { title: '진행', tags: ['quick', 'simultaneous', 'open-info', 'hidden-info', 'player-elimination', 'luck'] },
];

const PLAYERS = [
  { value: '', label: '전체' },
  { value: '2', label: '2명' },
  { value: '3', label: '3명' },
  { value: '4', label: '4명' },
  { value: '5', label: '5명' },
  { value: '7', label: '7명+' },
];
const TIMES = [
  { value: '', label: '전체' },
  { value: '20', label: '~20분' },
  { value: '30', label: '~30분' },
  { value: '60', label: '~1시간' },
];
const WEIGHTS = [
  { value: '', label: '전체' },
  { value: 'light', label: '쉬움' },
  { value: 'medium', label: '보통' },
  { value: 'heavy', label: '어려움' },
];
const labelOf = (opts: { value: string; label: string }[], v: string) => opts.find((o) => o.value === v)?.label ?? v;

/** 필터는 모두 주소(?q=&players=&time=&weight=&bots=&tag=&sort=)에 담아 공유·뒤로 가기가 되게 */
export function SearchPage({ search }: { search: string }) {
  const params = new URLSearchParams(search);
  const query: GameQuery = {
    q: params.get('q') ?? '',
    players: Number(params.get('players')) || undefined,
    maxMinutes: Number(params.get('time')) || undefined,
    weight: (params.get('weight') as GameQuery['weight']) || undefined,
    bots: params.get('bots') === '1',
    tags: params.getAll('tag'),
    sort: (params.get('sort') as Sort) || 'recommended',
    includeSoon: params.get('soon') === '1',
  };
  const results = useMemo(() => searchGames(GAMES, query, TAG_LABELS), [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const used = new Set(GAMES.flatMap((g) => g.tags));
  const groups = TAG_GROUPS.map((gr) => ({ ...gr, tags: gr.tags.filter((t) => used.has(t)) })).filter((gr) => gr.tags.length);
  // 묶음에 없는 새 태그도 놓치지 않게 마지막 묶음 끝에 붙인다
  const grouped = new Set(groups.flatMap((gr) => gr.tags));
  const extra = [...used].filter((t) => !grouped.has(t));
  if (extra.length) groups[groups.length - 1].tags.push(...extra);
  const countFor = (t: string) => searchGames(GAMES, { ...query, tags: [...new Set([...(query.tags ?? []), t])] }, TAG_LABELS).length;
  // 좁은 화면에서는 조건을 접어 두고 목록을 먼저 보여 준다
  const [open, setOpen] = useState(() => typeof matchMedia === 'undefined' || matchMedia('(min-width: 761px)').matches);
  const [more, setMore] = useState(() => (query.tags ?? []).some((t) => !groups[0]?.tags.includes(t)));

  const update = (patch: Record<string, string | string[] | null>) => {
    const p = new URLSearchParams(search);
    for (const [k, v] of Object.entries(patch)) {
      p.delete(k);
      if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
      else if (v) p.set(k, v);
    }
    const s = p.toString();
    navigate(`/games${s ? `?${s}` : ''}`, { replace: true });
  };
  const toggleTag = (t: string) => update({ tag: query.tags!.includes(t) ? query.tags!.filter((x) => x !== t) : [...query.tags!, t] });

  // 고른 조건을 칩으로 (누르면 그 조건만 지움)
  const active: { key: string; label: string; clear: () => void }[] = [];
  if (query.q) active.push({ key: 'q', label: `「${query.q}」`, clear: () => update({ q: null }) });
  if (query.players) active.push({ key: 'players', label: labelOf(PLAYERS, String(query.players)), clear: () => update({ players: null }) });
  if (query.maxMinutes) active.push({ key: 'time', label: labelOf(TIMES, String(query.maxMinutes)), clear: () => update({ time: null }) });
  if (query.weight) active.push({ key: 'weight', label: `난이도 ${labelOf(WEIGHTS, query.weight)}`, clear: () => update({ weight: null }) });
  if (query.bots) active.push({ key: 'bots', label: '봇과 함께', clear: () => update({ bots: null }) });
  for (const t of query.tags ?? []) active.push({ key: `tag-${t}`, label: `#${TAG_LABELS[t] ?? t}`, clear: () => toggleTag(t) });

  const tagChip = (t: string) => {
    const on = query.tags!.includes(t);
    const n = on ? null : countFor(t);
    return (
      <button key={t} className={`chip f-chip ${on ? 'on' : ''}`} aria-pressed={on} disabled={n === 0} onClick={() => toggleTag(t)}>
        {TAG_LABELS[t] ?? t}
        {n !== null && <span className="f-count">{n}</span>}
      </button>
    );
  };

  return (
    <div className="search-page">
      <header className="search-top">
        <div>
          <h1>게임 찾기</h1>
          <p className="muted small">게임 {GAMES.filter((g) => g.status === 'live').length}개 중에서 인원·시간·분위기로 골라 보세요</p>
        </div>
        <form
          role="search"
          className="hero-search"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() || null });
          }}
        >
          <input name="q" defaultValue={query.q} key={query.q} placeholder="게임 이름이나 특징으로 찾아보세요" aria-label="게임 검색" />
          <button className="btn primary">찾기</button>
        </form>
      </header>

      <button className="btn f-toggle" aria-expanded={open} aria-controls="filter-bar" onClick={() => setOpen(!open)}>
        <Icon name="search" /> 조건 고르기{active.length > 0 ? ` (${active.length}개 고름)` : ''} <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      <section id="filter-bar" className={`filter-bar panel ${open ? '' : 'closed'}`} aria-label="찾기 조건">
        <div className="f-main">
          <div className="f-group">
            <h3>인원</h3>
            <SegmentedControl label="인원" value={String(query.players ?? '')} options={PLAYERS} onChange={(v) => update({ players: v || null })} />
          </div>
          <div className="f-group">
            <h3>시간</h3>
            <SegmentedControl label="시간" value={String(query.maxMinutes ?? '')} options={TIMES} onChange={(v) => update({ time: v || null })} />
          </div>
          <div className="f-group">
            <h3>난이도</h3>
            <SegmentedControl label="난이도" value={query.weight ?? ''} options={WEIGHTS} onChange={(v) => update({ weight: v || null })} />
          </div>
          <div className="f-group">
            <h3>혼자서도</h3>
            <button className={`chip f-chip f-bots ${query.bots ? 'on' : ''}`} aria-pressed={!!query.bots} onClick={() => update({ bots: query.bots ? null : '1' })}>
              <Icon name="bot" /> 봇과 함께
            </button>
          </div>
        </div>
        {groups.map((gr, i) =>
          i === 0 || more ? (
            <div className="f-tags" key={gr.title}>
              <h3>{gr.title}</h3>
              <div className="tag-cloud">{gr.tags.map(tagChip)}</div>
            </div>
          ) : null,
        )}
        {groups.length > 1 && (
          <button className="btn ghost tiny f-more" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? '특징 접기' : `특징 더 보기 (${groups.slice(1).reduce((a, g) => a + g.tags.length, 0)}개)`}
            <span aria-hidden> {more ? '▴' : '▾'}</span>
          </button>
        )}
      </section>

      <section className="results">
        <div className="results-head">
          <div className="results-count">
            <span>
              게임 <b>{results.length}</b>개
            </span>
            {active.length > 0 && (
              <ul className="active-filters" aria-label="고른 조건">
                {active.map((a) => (
                  <li key={a.key}>
                    <button className="chip small-chip on" onClick={a.clear} aria-label={`${a.label} 조건 지우기`}>
                      {a.label} <span aria-hidden>×</span>
                    </button>
                  </li>
                ))}
                <li>
                  <button className="btn ghost tiny" onClick={() => navigate('/games', { replace: true })}>
                    모두 지우기
                  </button>
                </li>
              </ul>
            )}
          </div>
          <label className="small sort">
            정렬{' '}
            <select value={query.sort} onChange={(e) => update({ sort: e.target.value === 'recommended' ? null : e.target.value })}>
              <option value="recommended">추천순</option>
              <option value="new">새로 나온 순</option>
              <option value="short">짧은 순</option>
              <option value="title">이름순</option>
            </select>
          </label>
        </div>
        {results.length ? (
          <div className="game-grid compact">
            {results.map((g) => (
              <GameCard key={g.id} game={g} compact />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="es-icon">
              <Icon name="search" size={48} />
            </div>
            <h2>조건에 맞는 게임이 없어요</h2>
            <p className="muted">조건을 하나씩 지우면 더 많은 게임을 볼 수 있어요.</p>
            <button className="btn" onClick={() => navigate('/games')}>
              조건 모두 지우기
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
