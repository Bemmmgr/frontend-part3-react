import toast from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { editCabin as editCabinApi } from "../../services/apiCabinWrites";
import type { Cabin } from "./cabinTypes";
import type { CabinWriteInput } from "./cabinWriteModel";

export function useEditCabin() {
  const queryClient = useQueryClient();
  const { mutate: editCabin, isLoading: isEditing } = useMutation<Cabin, Error, { newCabinData: CabinWriteInput; id: number }>({
    mutationFn: editCabinApi,
    onSuccess: () => {
      toast.success("Cabin successfully edited");
      queryClient.invalidateQueries({
        queryKey: ["cabins"],
      });
    },
    onError: (err) => {
      toast.error(err.message);
      void queryClient.invalidateQueries({ queryKey: ["cabins"] });
    },
  });

  return { isEditing, editCabin };
}
