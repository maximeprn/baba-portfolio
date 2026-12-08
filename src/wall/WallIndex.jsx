/**
 * Index (S7): every project in the current filter as a table, sortable by
 * client and by year. A row opens its project. With a mouse, a small
 * picture of the project follows the cursor over the rows.
 */
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { sizedImageUrl } from './media';
import { indexRows } from './indexRows';
import { TopBar } from './WallBars';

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
  const show = (row) => {
    const img = ref.current;
    if (!img || !canHover) return;
    img.src = sizedImageUrl(row.cover.src || row.cover.poster, 200, window.devicePixelRatio || 1);
    img.style.display = 'block';
  };
  const move = (e) => {
    const img = ref.current;
    if (!img || !canHover) return;
    img.style.transform = `translate3d(${Math.min(e.clientX + 24, window.innerWidth - 220)}px,${Math.min(e.clientY + 18, window.innerHeight - 180)}px,0)`;
  };
  const hide = () => { if (ref.current) ref.current.style.display = 'none'; };
  return { ref, show, move, hide };
}

function Row({ row, peek }) {
  const cells = [[row.client, ''], [row.project, ''], [row.type, 'is-small'], [row.year ?? '', 'is-small is-year']];
  return (
    <tr onMouseEnter={() => peek.show(row)} onMouseMove={peek.move} onMouseLeave={peek.hide}>
      {cells.map(([text, cls], i) => (
        <td key={i} className={cls}>
          {/* One link per row in the tab order; the other cells are click targets for the mouse. */}
          <Link to={row.url} tabIndex={i === 0 ? undefined : -1} aria-hidden={i === 0 ? undefined : true}>{text}</Link>
        </td>
      ))}
    </tr>
  );
}

export default function WallIndex({ items, filter, onView, onFilter, canHover }) {
  const [sort, setSort] = useState({ id: 'client', dir: 'asc' });
  const rows = useMemo(() => indexRows(items, { filter, sort: sort.id, dir: sort.dir }), [items, filter, sort]);
  const peek = usePeek(canHover);
  const onSort = (id) => setSort((s) => ({ id, dir: s.id === id && s.dir === 'asc' ? 'desc' : 'asc' }));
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
          {rows.map((r) => <Row key={r.slug} row={r} peek={peek} />)}
        </tbody>
      </table>
      <img ref={peek.ref} className="wall-peek" alt="" />
    </div>
  );
}
