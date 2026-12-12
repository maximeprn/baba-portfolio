/**
 * Index (S7): every project in the current filter as a table, sortable by
 * client and by year. A row opens its project. With a mouse, a small
 * picture of the project follows the cursor over the rows.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { sizedImageUrl } from './media';
import { indexRows } from './indexRows';
import { TopBar } from './WallBars';

const TAP_OPEN_DELAY_MS = 300;

function SortHeader({ id, label, sort, dir, onSort, className = '' }) {
  const active = sort === id;
  return (
    <th className={className} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(id)}>
        {label}
        <span aria-hidden="true">{active ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}</span>
      </button>
    </th>
  );
}

function usePeek(canHover) {
  const ref = useRef(null);
  const [src, setSrc] = useState('');
  const show = (row) => {
    if (!canHover) return;
    const url = sizedImageUrl(row.cover.src || row.cover.poster, 200, window.devicePixelRatio || 1);
    setSrc(url || '');
  };
  const move = (e) => {
    const img = ref.current;
    if (!img || !canHover) return;
    img.style.display = 'block';
    img.style.transform = `translate3d(${Math.min(e.clientX + 24, window.innerWidth - 220)}px,${Math.min(e.clientY + 18, window.innerHeight - 180)}px,0)`;
  };
  const hide = () => {
    if (ref.current) ref.current.style.display = 'none';
    setSrc('');
  };
  return { ref, src, show, move, hide };
}

function Row({ row, peek, tapped, onOpen }) {
  const cells = [[row.client, ''], [row.project, ''], [row.type, 'is-small'], [row.year ?? '', 'is-small is-year']];
  return (
    <tr className={tapped ? 'is-tapped' : undefined} onMouseEnter={() => peek.show(row)} onMouseMove={peek.move} onMouseLeave={peek.hide}>
      {cells.map(([text, cls], i) => (
        <td key={i} className={cls}>
          {/* One link per row in the tab order; the other cells are click targets for the mouse. */}
          <Link
            to={row.url}
            tabIndex={i === 0 ? undefined : -1}
            aria-hidden={i === 0 ? undefined : true}
            onClick={(e) => onOpen(e, row)}
          >
            {text !== '' ? <span className="wall-index-chip">{text}</span> : null}
          </Link>
        </td>
      ))}
    </tr>
  );
}

export default function WallIndex({ items, filter, onView, onFilter, canHover }) {
  const [sort, setSort] = useState({ id: 'client', dir: 'asc' });
  const [tappedSlug, setTappedSlug] = useState(null);
  const tapTimerRef = useRef(0);
  const navigate = useNavigate();
  const rows = useMemo(() => indexRows(items, { filter, sort: sort.id, dir: sort.dir }), [items, filter, sort]);
  const peek = usePeek(canHover);
  const onSort = (id) => setSort((s) => ({ id, dir: s.id === id && s.dir === 'asc' ? 'desc' : 'asc' }));
  const onOpenRow = (e, row) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (canHover && window.innerWidth > 699) return;
    e.preventDefault();
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    setTappedSlug(row.slug);
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = 0;
      setTappedSlug(null);
      navigate(row.url);
    }, TAP_OPEN_DELAY_MS);
  };
  useEffect(() => () => {
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
  }, []);
  return (
    <div className="wall-index" data-testid="wall-index">
      <div className="wall-index-top">
        <TopBar view="index" filter={filter} onView={onView} onFilter={onFilter} />
      </div>
      <table>
        <caption className="wall-sr-only">All projects</caption>
        <thead>
          <tr>
            <SortHeader id="client" label="Client" sort={sort.id} dir={sort.dir} onSort={onSort} />
            <th>Project</th>
            <th>Type</th>
            <SortHeader id="year" label="Year" sort={sort.id} dir={sort.dir} onSort={onSort} className="is-year" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => <Row key={r.slug} row={r} peek={peek} tapped={tappedSlug === r.slug} onOpen={onOpenRow} />)}
        </tbody>
      </table>
      {peek.src && <img ref={peek.ref} className="wall-peek" src={peek.src} alt="" style={{ display: 'block' }} />}
    </div>
  );
}
