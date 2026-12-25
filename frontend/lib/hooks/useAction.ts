'use client';

import { useMutation, type DocumentNode, type OperationVariables } from '@apollo/client';
import { useCallback } from 'react';
import { useToast } from '@/components/ui/toast';
import { errorMessage } from '../graphql/errors';

type RefetchQueries = Array<DocumentNode | string>;

interface ActionOptions<TData> {
  /** Toast shown on success; a function can read the mutation result. */
  success?: string | ((data: TData) => string);
  refetchQueries?: RefetchQueries;
}

/**
 * A mutation that reports its own outcome as a toast. `run` resolves to the
 * result, or null when it failed (the error has already been shown).
 */
export function useAction<TData = unknown, TVariables extends OperationVariables = OperationVariables>(
  mutation: DocumentNode,
  { success, refetchQueries }: ActionOptions<TData> = {},
) {
  const toast = useToast();
  const [mutate, state] = useMutation<TData, TVariables>(mutation, {
    refetchQueries,
    awaitRefetchQueries: true,
  });

  const run = useCallback(
    async (variables: TVariables): Promise<TData | null> => {
      try {
        const { data } = await mutate({ variables });
        if (!data) return null;
        if (success) toast.success(typeof success === 'function' ? success(data) : success);
        return data;
      } catch (error) {
        toast.error(errorMessage(error));
        return null;
      }
    },
    [mutate, success, toast],
  );

  return [run, state] as const;
}
