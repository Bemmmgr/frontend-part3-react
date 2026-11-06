import toast from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { deleteCabin as deleteCabinApi } from "../../services/apiCabinWrites";

// 27013 - abstracting react query into custom delete hooks
export function useDeleteCabin() {
  const queryClient = useQueryClient();

  const { isLoading: isDeleting, mutate: deleteCabin } = useMutation<void, Error, number>({
    mutationFn: (id) => deleteCabinApi(id),
    // get query client, call invalidateQueries
    onSuccess: () => {
      toast.success("Cabin successfully deleted");

      queryClient.invalidateQueries({
        queryKey: ["cabins"],
      });
    },
    onError: (err) => {
      toast.error(err.message);
      void queryClient.invalidateQueries({ queryKey: ["cabins"] });
    },
  });

  return { isDeleting, deleteCabin };
}
