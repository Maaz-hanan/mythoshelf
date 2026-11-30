import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { createMedia, updateMedia } from "../../api/media";
import { ApiError } from "../../api/client";
import { useToast } from "../../components/ui/toast-context";
import { PageLoading } from "../auth/PageLoading";
import { emptyFormValues, valuesFromDetail } from "./formModel";
import { MediaForm } from "./MediaForm";
import { libraryKeys, useMediaDetail } from "./queries";

/** /library/new */
export function NewMediaPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Add a title</h1>
      <MediaForm
        initialValues={emptyFormValues}
        submitLabel="Add to library"
        onCancel={() => void navigate("/library")}
        onSubmit={async (payload) => {
          const created = await createMedia(payload);
          await queryClient.invalidateQueries({ queryKey: libraryKeys.all });
          toast.show(`Added “${created.title}”.`);
          void navigate(`/library/${created.id}`);
        }}
      />
    </div>
  );
}

/** /library/:id/edit */
export function EditMediaPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const detail = useMediaDetail(id);

  if (detail.isPending) return <PageLoading />;
  if (detail.isError) {
    const notFound = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <div className="space-y-3">
        <p role="alert">
          {notFound ? "That title doesn't exist in your library." : "Couldn't load this title."}
        </p>
        <Link to="/library" className="underline">
          Back to your library
        </Link>
      </div>
    );
  }
  const media = detail.data;

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Edit “{media.title}”</h1>
      <MediaForm
        // key: if the saved title changes (another save), the form restarts with the saved values
        key={media.updatedAt}
        initialValues={valuesFromDetail(media)}
        submitLabel="Save changes"
        onCancel={() => void navigate(`/library/${media.id}`)}
        onSubmit={async (payload) => {
          const saved = await updateMedia(media.id, payload);
          await queryClient.invalidateQueries({ queryKey: libraryKeys.all });
          toast.show(`Saved “${saved.title}”.`);
          void navigate(`/library/${saved.id}`);
        }}
      />
    </div>
  );
}
