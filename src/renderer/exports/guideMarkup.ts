/** What the printed quick guide and the printed manual share. */
import escapeHtml from '../utils/escapeHtml';
import withScreenNames from '../guide/names';

/** The heading, and a [button] of the app. */
export const GUIDE_CSS = `
.guide-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 2.5mm;
  border-bottom: 0.9mm solid var(--navy);
}
.guide-head h1 { font-size: 21pt; line-height: 1.15; color: var(--navy); }
.guide-head p { font-weight: 700; color: var(--muted); }
.btn {
  padding: 0 1.2mm;
  border: 0.25mm solid #7f8da3;
  border-radius: 0.9mm;
  background: var(--zebra);
  font-size: 9.5pt;
  font-weight: 700;
  white-space: nowrap;
}
`;

/** A step as HTML: **bold** and [buttons]. */
export const stepHtml = (step: string): string =>
  escapeHtml(withScreenNames(step))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[(.+?)\]/g, '<span class="btn">$1</span>');
