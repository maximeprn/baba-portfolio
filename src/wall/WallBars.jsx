/**
 * Wall bars (S12): Wall / Index on the top left, All / Film / Photo on the
 * top right, phone and email on the bottom left.
 *
 * Drawn twice inside the wall stage: a black copy under the tiles and a
 * white copy over them. The engine clips the white copy to the tiles under
 * each bar, every frame, so the bars read black on paper and white over
 * pictures. Only the black copy is in the tab order and the accessibility
 * tree; both copies take clicks.
 */
const VIEWS = [['wall', 'Wall'], ['index', 'Index']];
const FILTERS = [['all', 'All'], ['film', 'Film'], ['photo', 'Photo']];

function Seg({ label, options, value, onPick, hidden }) {
  return (
    <div className="wall-seg" role={hidden ? undefined : 'group'} aria-label={hidden ? undefined : label}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={hidden ? undefined : value === key}
          className={value === key ? 'is-on' : ''}
          tabIndex={hidden ? -1 : undefined}
          onClick={() => onPick(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function TopBar({ view, filter, onView, onFilter, hidden = false }) {
  return (
    <div className="wall-bar wall-topbar">
      <Seg label="View" options={VIEWS} value={view} onPick={onView} hidden={hidden} />
      <Seg label="Show" options={FILTERS} value={filter} onPick={onFilter} hidden={hidden} />
    </div>
  );
}

function Contact({ contact, hidden }) {
  if (!contact.length) return null;
  return (
    <address className="wall-bar wall-contact">
      {contact.map((c) => (c.href
        ? <a key={c.text} href={c.href} tabIndex={hidden ? -1 : undefined}>{c.text}</a>
        : <span key={c.text}>{c.text}</span>))}
    </address>
  );
}

export default function WallBars(props) {
  const { contact } = props;
  return (
    <>
      <nav className="wall-bars" aria-label="Wall">
        <TopBar {...props} />
        <Contact contact={contact} />
      </nav>
      <div className="wall-bars-over" aria-hidden="true">
        <TopBar {...props} hidden />
        <Contact contact={contact} hidden />
      </div>
    </>
  );
}
