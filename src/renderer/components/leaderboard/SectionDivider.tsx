import React from 'react';

interface SectionDividerProps {
  label: string;
}

/**
 * A label between table sections, with a rule beside it. Sentence case at
 * normal size, full-strength navy: small uppercase labels are hard to read
 * outdoors (AGENTS.md).
 */
function SectionDivider({ label }: SectionDividerProps) {
  return <div className="section-divider">{label}</div>;
}

export default SectionDivider;
