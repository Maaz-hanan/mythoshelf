import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { SelectField } from "../../components/ui/SelectField";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { TextField } from "../../components/ui/TextField";
import { applyApiError } from "../auth/formErrors";
import { FORM_FIELDS, mediaFormSchema, toPayload, type MediaFormValues } from "./formModel";
import { GenrePicker } from "./GenrePicker";
import { STATUS_ORDER, TYPE_OPTIONS, statusLabel } from "./labels";
import { TagInput } from "./TagInput";

type Props = {
  initialValues: MediaFormValues;
  submitLabel: string;
  /** Receives the request body. Throw (e.g. an ApiError) to show the failure on the form. */
  onSubmit: (payload: ReturnType<typeof toPayload>) => Promise<void>;
  onCancel: () => void;
};

/** One form for adding and for editing a title. */
export function MediaForm({ initialValues, submitLabel, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MediaFormValues>({
    resolver: zodResolver(mediaFormSchema),
    defaultValues: initialValues,
  });
  const mediaType = useWatch({ control, name: "mediaType" });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(toPayload(values));
    } catch (error) {
      applyApiError(error, setError, FORM_FIELDS);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={errors.root?.server?.message} />

      <TextField label="Title" error={errors.title?.message} {...register("title")} />

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Type" error={errors.mediaType?.message} {...register("mediaType")}>
          {TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <SelectField label="Status" error={errors.status?.message} {...register("status")}>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status, mediaType)}
            </option>
          ))}
        </SelectField>
      </div>

      {mediaType === "OTHER" && (
        <TextField
          label="Name of this type"
          hint="For example: Board game, Podcast, Documentary series. Optional."
          error={errors.customTypeLabel?.message}
          {...register("customTypeLabel")}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Your rating"
          inputMode="decimal"
          hint="0 to 10, one decimal at most. Leave empty if you haven't rated it."
          error={errors.personalRating?.message}
          {...register("personalRating")}
        />
        <TextField
          label="Release year"
          inputMode="numeric"
          error={errors.releaseYear?.message}
          {...register("releaseYear")}
        />
      </div>

      <Controller
        control={control}
        name="genreIds"
        render={({ field }) => (
          <GenrePicker
            value={field.value}
            onChange={field.onChange}
            error={errors.genreIds?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="tagNames"
        render={({ field }) => (
          <TagInput
            value={field.value}
            onChange={field.onChange}
            error={errors.tagNames?.message}
          />
        )}
      />

      <TextAreaField
        label="Description"
        error={errors.description?.message}
        {...register("description")}
      />
      <TextField
        label="Source link"
        type="url"
        inputMode="url"
        autoCapitalize="none"
        hint="Where you watch or read it. Only http:// and https:// links are accepted."
        error={errors.sourceUrl?.message}
        {...register("sourceUrl")}
      />
      <TextAreaField
        label="Your notes"
        hint="Private. Only you can see them."
        rows={5}
        error={errors.personalNotes?.message}
        {...register("personalNotes")}
      />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
