import styled from "styled-components";
import Table from "../../ui/Table";
import { formatCurrency } from "../../utils/helpers";
import CabinRowActions from "./CabinRowActions";
import type { Cabin as CabinData } from "./cabinTypes";

const Img = styled.img`
  display: block;
  width: 6.4rem;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  object-position: center;
  transform: scale(1.5) translateX(-7px);
`;

const Cabin = styled.div`
  font-size: 1.6rem;
  font-weight: 600;
  color: var(--color-grey-600);
  font-family: "Sono";
`;

const Price = styled.div`
  font-family: "Sono";
  font-weight: 600;
`;

const Discount = styled.div`
  font-family: "Sono";
  font-weight: 500;
  color: var(--color-green-700);
`;

type Props = { cabin: CabinData };

function CabinRow({ cabin }: Props) {
  const { name, maxCapacity, regularPrice, discount, image } = cabin;
  return (
    <Table.Row>
      {image ? <Img src={image} alt={name ?? "Cabin"} /> : <span>No image</span>}
      <Cabin>{name ?? "Unnamed cabin"}</Cabin>
      <div>
        {maxCapacity === null
          ? "Capacity unavailable"
          : `Fits up to ${maxCapacity} guests`}
      </div>
      <Price>
        {regularPrice === null ? "Unavailable" : formatCurrency(regularPrice)}
      </Price>
      {discount === null ? (
        <span>Unknown</span>
      ) : discount === 0 ? (
        <span>&mdash;</span>
      ) : (
        <Discount>{formatCurrency(discount)}</Discount>
      )}
      <CabinRowActions cabin={cabin} />
    </Table.Row>
  );
}

export default CabinRow;
