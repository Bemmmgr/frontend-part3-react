import CabinRow from "./CabinRow";
import Table from "../../ui/Table";
import Spinner from "../../ui/Spinner";
import { useCabins } from "./useCabins";
import Menus from "../../ui/Menus";
import { useSearchParams } from "react-router-dom";
import Empty from "../../ui/Empty";
import CabinQueryError from "./CabinQueryError";
import { getVisibleCabins } from "./cabinTableModel";
import type { Cabin } from "./cabinTypes";

// 27005 - fetching cabins data
function CabinTable() {
  const { isLoading, cabins, isError, isFetching, refetch } = useCabins();
  // 29002 -
  const [searchParams] = useSearchParams();

  if (isLoading) return <Spinner role="status" aria-label="Loading cabins" />;

  const queryError = (
    <CabinQueryError
      onRetry={() => void refetch()}
      isRetrying={isFetching}
      hasCachedData={cabins !== undefined}
    />
  );
  if (!cabins) return queryError;

  const sortedCabins = getVisibleCabins(
    cabins,
    searchParams.get("discount"),
    searchParams.get("sortBy"),
  );

  return (
    <>
      {isError && queryError}
      {!cabins.length ? (
        <Empty resourceName="cabins" />
      ) : (
        <Menus>
          <Table columns="0.6fr 1.8fr 2.2fr 1fr 1fr 1fr">
            <Table.Header>
              <div></div>
              <div>Cabin</div>
              <div>Capacity</div>
              <div>Price</div>
              <div>Discount</div>
              <div></div>
            </Table.Header>

            <Table.Body
              data={sortedCabins}
              render={(cabin: Cabin) => <CabinRow key={cabin.id} cabin={cabin} />}
            />
          </Table>
        </Menus>
      )}
    </>
  );
}

export default CabinTable;
