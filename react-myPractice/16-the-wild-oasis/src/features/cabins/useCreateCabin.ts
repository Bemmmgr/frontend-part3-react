import toast from "react-hot-toast";
import { createCabin as createCabinApi } from "../../services/apiCabinWrites";
import type { Cabin } from "./cabinTypes";
import type { CabinWriteInput } from "./cabinWriteModel";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export function useCreateCabin() {
  const queryClient = useQueryClient();

  const { mutate: createCabin, isLoading: isCreating } = useMutation<Cabin, Error, CabinWriteInput>({
    mutationFn: createCabinApi,
    onSuccess: () => {
      toast.success("New cabin successfully created");
      queryClient.invalidateQueries({
        queryKey: ["cabins"],
      });
    },
    onError: (err) => {
      toast.error(err.message);
      void queryClient.invalidateQueries({ queryKey: ["cabins"] });
    },
  });

  return { isCreating, createCabin };
}
