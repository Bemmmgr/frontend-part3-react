import { useQuery } from "@tanstack/react-query";
import { getCabins } from "../../services/apiCabinReads";
import type { Cabin } from "./cabinTypes";

export function useCabins() {
  const {
    isLoading,
    data: cabins,
    error,
    isError,
    isFetching,
    refetch,
  } = useQuery<Cabin[], Error>({
    queryKey: ["cabins"],
    // query func: responsible for actual querying: fetch data from api
    queryFn: getCabins,
  });

  return { isLoading, cabins, error, isError, isFetching, refetch };
}
