'use client';

import type { DocumentNode } from '@apollo/client';
import { useCallback } from 'react';
import { useAction } from './useAction';

interface ConfirmedDeleteOptions {
  /** What is being deleted, e.g. "listing" or "student". */
  noun: string;
  /** Extra consequence shown in the confirmation, e.g. "Its applications go with it." */
  warning?: string;
  /** Deletes return only a boolean, so the caller reloads its list here. */
  onDeleted(): Promise<unknown>;
}

/** Ask for confirmation, run a `removeX(id)` mutation, then reload. */
export function useConfirmedDelete(mutation: DocumentNode, { noun, warning, onDeleted }: ConfirmedDeleteOptions) {
  const label = noun.charAt(0).toUpperCase() + noun.slice(1);
  const [remove, state] = useAction<unknown, { id: string }>(mutation, { success: `${label} deleted` });

  const confirmAndDelete = useCallback(
    async (id: string, name: string) => {
      const message = [`Delete ${noun} "${name}"?`, warning, 'This cannot be undone.'].filter(Boolean).join(' ');
      if (!window.confirm(message)) return;
      if (await remove({ id })) await onDeleted();
    },
    [noun, warning, remove, onDeleted],
  );

  return [confirmAndDelete, state] as const;
}
