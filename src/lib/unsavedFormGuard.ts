// Point 5: a lightweight, framework-agnostic way to warn before leaving
// a page with an open, unsaved form — e.g. the Create/Edit Event modal
// on Events.tsx. React Router unmounts the whole page on navigation, so
// anything not yet saved (like an uploaded poster image, which can't be
// persisted anywhere else) is silently lost; this is what actually
// caused "poster/logo images not persisting" — confirmed directly with
// the client: it happened when clicking to a different sidebar page
// (e.g. Overview) and back, not when switching steps within the form
// itself.
//
// Deliberately a plain module-level flag rather than React context:
// nothing here needs to trigger a re-render, it's only checked at the
// moment of a navigation attempt.
let dirty = false;
let message = "You have unsaved changes. Leave this page and lose them?";

export const setFormDirty = (value: boolean, customMessage?: string) => {
  dirty = value;
  if (customMessage) message = customMessage;
};

export const isFormDirty = () => dirty;
export const getFormDirtyMessage = () => message;

export const confirmLeaveIfDirty = (): boolean => {
  if (!dirty) return true;
  return window.confirm(message);
};
