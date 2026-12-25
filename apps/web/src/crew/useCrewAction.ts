import { useMutation, useQueryClient } from '@tanstack/react-query';
import { keys } from '../api/queries.ts';
import { s } from '../strings.ts';
import { problemText, useToast } from '../toast.tsx';

/** A change made by the crew: it says how it went and refreshes everything it could touch. */
export function useCrewAction<Input>(run: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: run,
    onSuccess: () => toast(s.crew.saved),
    onError: (error) => toast(problemText(error)),
    onSettled: () =>
      Promise.all([keys.crew, keys.campaign, keys.buyer].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}
