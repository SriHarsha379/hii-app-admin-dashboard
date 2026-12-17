import React from 'react';

interface GenreTagProps {
  label: string;
}

// Single canonical genre pill style, used everywhere genres are displayed.
// Matches the EventProfilePreview style (rounded-full, frosted) since that's
// the most polished of the existing variants.
export default function GenreTag({ label }: GenreTagProps) {
  return (
    <span className="px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-[8px] font-black text-white uppercase tracking-[0.2em] border border-white/10">
      {label}
    </span>
  );
}
