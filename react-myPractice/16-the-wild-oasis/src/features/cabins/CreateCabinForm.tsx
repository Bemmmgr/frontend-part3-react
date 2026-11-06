import { useForm } from "react-hook-form";

import Input from "../../ui/Input";
import Form from "../../ui/Form";
import FormRow from "../../ui/FormRow";
import Button from "../../ui/Button";
import FileInput from "../../ui/FileInput";
import Textarea from "../../ui/Textarea";
import { useEditCabin } from "./useEditCabin";
import { useCreateCabin } from "./useCreateCabin";

import type { Cabin } from "./cabinTypes";
import type { CabinFormValues } from "./cabinWriteModel";
import { formToCabinInput } from "./cabinWriteModel";

type Props = { cabinToEdit?: Cabin; onCloseModal?: () => void };

function CreateCabinForm({ cabinToEdit, onCloseModal }: Props) {
  // 27013 - refactoring create/edit by abstracting react query
  const { isCreating, createCabin } = useCreateCabin();
  const { isEditing, editCabin } = useEditCabin();
  const isWorking = isCreating || isEditing;

  const editId = cabinToEdit?.id;
  const isEditSession = editId !== undefined;
  const { register, handleSubmit, reset, getValues, setError, formState } = useForm<CabinFormValues>({
    defaultValues: {
      name: cabinToEdit?.name ?? "",
      maxCapacity: cabinToEdit?.maxCapacity ?? undefined,
      regularPrice: cabinToEdit?.regularPrice ?? undefined,
      discount: cabinToEdit ? cabinToEdit.discount ?? undefined : 0,
      description: cabinToEdit?.description ?? "",
    },
  });
  const { errors } = formState;

  function onSubmit(values: CabinFormValues) {
    if (isWorking) return;
    try {
      const input = formToCabinInput(values, cabinToEdit?.image ?? null);
      const options = {
        onSuccess: () => { reset(); onCloseModal?.(); },
        onError: (error: Error) => setError("root", { message: error.message }),
      };
      if (editId !== undefined) editCabin({ newCabinData: input, id: editId }, options);
      else createCabin(input, options);
    } catch (error) {
      setError("root", { message: error instanceof Error ? error.message : "Invalid cabin data" });
    }
  }

  return (
    <Form
      onSubmit={handleSubmit(onSubmit)}
      type={onCloseModal ? "modal" : "regular"}
    >
      {errors.root?.message && <p role="alert">{errors.root.message}</p>}
      <FormRow label="Cabin name" error={errors?.name?.message}>
        <Input
          type="text"
          id="name"
          disabled={isWorking}
          {...register("name", {
            required: "This field is required",
          })}
        />
      </FormRow>

      <FormRow label="Maximum capacity" error={errors?.maxCapacity?.message}>
        <Input
          type="number"
          id="maxCapacity"
          disabled={isWorking}
          {...register("maxCapacity", {
            valueAsNumber: true,
            validate: (value) => Number.isInteger(value) && value <= 32767 || "Enter an integer up to 32767",
            required: "This field is required",
            min: {
              value: 1,
              message: "Capacity should be at least 1",
            },
          })}
        />
      </FormRow>

      <FormRow label="Regular price" error={errors?.regularPrice?.message}>
        <Input
          type="number"
          id="regularPrice"
          disabled={isWorking}
          {...register("regularPrice", {
            valueAsNumber: true,
            validate: (value) => Number.isInteger(value) && value >= 0 && value <= 32767 || "Enter an integer from 0 to 32767",
            required: "This field is required",
          })}
        />
      </FormRow>

      <FormRow label="Discount" error={errors?.discount?.message}>
        <Input
          type="number"
          id="discount"
          disabled={isWorking}
          {...register("discount", {
            valueAsNumber: true,
            required: "This field is required",
            validate: (value) =>
              Number.isInteger(value) && value >= 0 && value <= 32767 && value <= getValues().regularPrice ||
              "Discount should be less than regular price",
          })}
        />
      </FormRow>

      <FormRow
        label="Description for website"
        error={errors?.description?.message}
      >
        <Textarea
          id="description"
          disabled={isWorking}
          {...register("description", {
            required: "This field is required",
          })}
        />
      </FormRow>

      <FormRow label="Cabin photo" error={errors.image?.message}>
        <FileInput
          id="image"
          accept="image/*"
          disabled={isWorking}
          type="file"
          {...register("image", {
            validate: (files) => {
              const file = files?.[0];
              if (!file) return !!cabinToEdit?.image || "A cabin photo is required";
              return file.size > 0 && file.type.startsWith("image/") || "Choose a non-empty image file";
            },
          })}
        />
      </FormRow>

      <FormRow>
        {/* type is an HTML attribute! */}
        <Button
          variation="secondary"
          type="reset"
          disabled={isWorking}
          onClick={() => onCloseModal?.()}
        >
          Cancel
        </Button>
        <Button disabled={isWorking}>
          {isEditSession ? "Edit cabin" : "Add cabin"}
        </Button>
      </FormRow>
    </Form>
  );
}

export default CreateCabinForm;
