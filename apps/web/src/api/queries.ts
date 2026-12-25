import type { Buyer, Campaign, CreateOrderInput, VerifyInput } from '@by/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './index.ts';

export const keys = {
  campaign: ['campaign'],
  buyer: ['buyer'],
  crew: ['crew'],
} as const;

/** The live numbers. Asked again every 15 seconds while the tab is visible. */
export const useCampaign = () =>
  useQuery<Campaign>({ queryKey: keys.campaign, queryFn: () => api.campaign(), refetchInterval: 15_000 });

export const useBuyer = () =>
  useQuery<Buyer | null>({ queryKey: keys.buyer, queryFn: () => api.buyer(), staleTime: 10_000, refetchInterval: 30_000 });

/** Every action that answers with the buyer puts that answer straight on screen. */
function useBuyerAction<Input>(run: (input: Input) => Promise<Buyer>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (buyer) => {
      client.setQueryData(keys.buyer, buyer);
      return client.invalidateQueries({ queryKey: keys.campaign });
    },
  });
}

export const useCreateOrder = () =>
  useBuyerAction(({ input, key }: { input: CreateOrderInput; key: string }) => api.createOrder(input, key));
export const useVerify = () => useBuyerAction((input: VerifyInput) => api.verify(input));
export const useCancelOrder = () => useBuyerAction(() => api.cancelOrder());
export const useSendDare = () => useBuyerAction((text: string) => api.sendDare(text));

export function useForgetBuyer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.forgetBuyer(),
    onSuccess: () => client.setQueryData(keys.buyer, null),
  });
}
