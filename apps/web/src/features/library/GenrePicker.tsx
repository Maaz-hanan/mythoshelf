import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createGenre } from "../../api/genres";
import { ApiError } from "../../api/client";
import { Button } from "../../components/ui/Button";
import { libraryKeys, useGenres } from "./queries";

const MAX_GENRES = 20;

type Props = {
  value: string[]; // selected genre ids
  onChange: (ids: string[]) => void;
  error?: string;
};

/** Checkbox list of every genre (predefined + your own), plus a small box to create a custom one. */
export function GenrePicker({ value, onChange, error }: Props) {
  const genres = useGenres();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string>();

  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((existing) => existing !== id) : [...value, id]);

  const addGenre = async () => {
    const trimmed = name.trim();
    if (!trimmed || adding) return;
    setAdding(true);
    setAddError(undefined);
    try {
      const created = await createGenre(trimmed);
      await queryClient.invalidateQueries({ queryKey: libraryKeys.genres });
      if (!value.includes(created.id)) onChange([...value, created.id]);
      setName("");
    } catch (caught) {
      setAddError(
        caught instanceof ApiError ? caught.message : "Couldn't add the genre. Please try again.",
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Genres</legend>

      {genres.isPending && <p className="text-sm text-ink-muted">Loading genres…</p>}
      {genres.isError && (
        <p role="alert" className="text-sm text-bad">
          Couldn't load genres.{" "}
          <button type="button" className="underline" onClick={() => void genres.refetch()}>
            Try again
          </button>
        </p>
      )}
      {genres.data && (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
          {genres.data.map((genre) => (
            <li key={genre.id}>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={value.includes(genre.id)}
                  onChange={() => toggle(genre.id)}
                  disabled={!value.includes(genre.id) && value.length >= MAX_GENRES}
                />
                <span>
                  {genre.name}
                  {genre.isCustom && <span className="text-ink-muted"> (yours)</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <label htmlFor="new-genre" className="block text-sm font-medium">
            New genre name
          </label>
          <input
            id="new-genre"
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault(); // Enter here must not submit the whole title form
                void addGenre();
              }
            }}
            className="w-56 rounded-control border border-line bg-canvas px-3 py-2 text-ink"
          />
        </div>
        <Button
          variant="secondary"
          onClick={() => void addGenre()}
          disabled={adding || name.trim() === ""}
        >
          {adding ? "Adding…" : "Add genre"}
        </Button>
      </div>
      {addError && (
        <p role="alert" className="text-sm text-bad">
          {addError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </fieldset>
  );
}
